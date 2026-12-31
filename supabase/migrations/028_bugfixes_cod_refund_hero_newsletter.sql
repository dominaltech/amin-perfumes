-- ============================================================================
-- Migration 028: Hero Theme Dark (White Text), Discovery Reward Cancellation Sync,
--                Serialized Online Order Lock, COD Atomic Stock RPC, & Newsletter
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Force all HERO banners to dark theme so slider overlay text is consistently white
UPDATE "Banner"
SET "theme" = 'dark'
WHERE "position" = 'HERO'
  AND "theme" <> 'dark';

-- 2. Store Footer Newsletter Subscribers in Supabase
CREATE TABLE IF NOT EXISTS "NewsletterSubscriber" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "email" TEXT NOT NULL UNIQUE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT ALL PRIVILEGES ON TABLE "NewsletterSubscriber" TO postgres, service_role;
REVOKE ALL ON TABLE "NewsletterSubscriber" FROM anon, authenticated;

-- 3. Make create_online_order_tx concurrency-safe under simultaneous webhook + verify calls
CREATE OR REPLACE FUNCTION create_online_order_tx(
  p_customer_id TEXT,
  p_customer_name TEXT,
  p_items JSONB,
  p_coupon_code TEXT,
  p_delivery_paise INTEGER,
  p_subtotal_paise INTEGER,
  p_discount_paise INTEGER,
  p_total_paise INTEGER,
  p_payment_status "PaymentStatus",
  p_razorpay_order_id TEXT,
  p_razorpay_payment_id TEXT,
  p_shipping_address JSONB
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing_order_id TEXT;
  v_order_id TEXT;
  v_order_no TEXT;
  v_item JSONB;
  v_variant RECORD;
  v_qty INTEGER;
  v_next_stock INTEGER;
BEGIN
  IF p_razorpay_order_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('order_tx:' || p_razorpay_order_id));
    SELECT o."id" INTO v_existing_order_id
    FROM "Order" o
    WHERE o."razorpayOrderId" = p_razorpay_order_id;
    IF FOUND THEN
      RETURN v_existing_order_id;
    END IF;
  END IF;

  v_order_no := 'AMN-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(FLOOR(1000 + RANDOM() * 9000)::TEXT, 4, '0') || '-' || RIGHT(EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT, 3);

  INSERT INTO "Order" (
    "orderNo", "customerId", "subtotalPaise", "discountPaise", "deliveryPaise",
    "totalPaise", "couponCode", "paymentStatus", "razorpayOrderId", "razorpayPaymentId",
    "orderStatus", "shippingAddress"
  )
  VALUES (
    v_order_no, p_customer_id, p_subtotal_paise, p_discount_paise, p_delivery_paise,
    p_total_paise, NULLIF(TRIM(COALESCE(p_coupon_code, '')), ''), p_payment_status,
    p_razorpay_order_id, p_razorpay_payment_id, 'PLACED', p_shipping_address
  )
  RETURNING "id" INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'qty')::INTEGER;
    SELECT v."id", v."stock", v."mlSize", v."sku", v."pricePaise", p."name" AS product_name
    INTO v_variant
    FROM "Variant" v
    JOIN "Product" p ON p."id" = v."productId"
    WHERE v."id" = (v_item->>'variantId')
    FOR UPDATE OF v;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product variant % not found', (v_item->>'variantId');
    END IF;

    IF v_variant."stock" < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (%). Available: %', v_variant.product_name, v_variant."mlSize", v_variant."stock";
    END IF;

    v_next_stock := v_variant."stock" - v_qty;

    UPDATE "Variant"
    SET "stock" = v_next_stock, "updatedAt" = NOW()
    WHERE "id" = v_variant."id";

    INSERT INTO "OrderItem" ("orderId", "variantId", "productName", "mlSize", "sku", "qty", "unitPricePaise")
    VALUES (v_order_id, v_variant."id", v_variant.product_name, v_variant."mlSize", v_variant."sku", v_qty, v_variant."pricePaise");

    INSERT INTO "StockLedger" ("variantId", "change", "balanceAfter", "reason", "refId", "note")
    VALUES (v_variant."id", -v_qty, v_next_stock, 'ONLINE_SALE', v_order_no, 'Website order by ' || p_customer_name);
  END LOOP;

  IF NULLIF(TRIM(COALESCE(p_coupon_code, '')), '') IS NOT NULL THEN
    UPDATE "Coupon" SET "usageCount" = "usageCount" + 1 WHERE "code" = UPPER(TRIM(p_coupon_code));
  END IF;

  RETURN v_order_id;
END;
$$;

-- 4. Update update_order_status_tx so cancelling/refunding restores Discovery Set reward cleanly
CREATE OR REPLACE FUNCTION update_order_status_tx(
  p_order_id TEXT,
  p_next_status "OrderStatus",
  p_user_id TEXT DEFAULT NULL,
  p_mark_refunded BOOLEAN DEFAULT false
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
  v_next_stock INTEGER;
  v_other_disc_order RECORD;
BEGIN
  SELECT * INTO v_order FROM "Order" WHERE "id" = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF p_next_status = 'CANCELLED' AND v_order."orderStatus" <> 'CANCELLED' THEN
    FOR v_item IN SELECT * FROM "OrderItem" WHERE "orderId" = p_order_id
    LOOP
      UPDATE "Variant"
      SET "stock" = "stock" + v_item."qty", "updatedAt" = NOW()
      WHERE "id" = v_item."variantId"
      RETURNING "stock" INTO v_next_stock;

      INSERT INTO "StockLedger" ("variantId", "change", "balanceAfter", "reason", "refId", "userId", "note")
      VALUES (v_item."variantId", v_item."qty", v_next_stock, 'CANCEL_RETURN', v_order."orderNo", p_user_id, 'Stock restored on order cancellation/refund');
    END LOOP;

    -- Restore Discovery Set one-time reward if redeemed on this cancelled order
    UPDATE "Customer"
    SET "discoveryRewardRedeemed" = false,
        "discoveryRewardRedeemedOrderId" = NULL,
        "discoveryRewardRedeemedAt" = NULL,
        "updatedAt" = NOW()
    WHERE "discoveryRewardRedeemedOrderId" = p_order_id;

    -- Revoke Discovery Set unlock if unlocked solely by this cancelled order
    SELECT o."id", o."createdAt" INTO v_other_disc_order
    FROM "Order" o
    JOIN "OrderItem" oi ON oi."orderId" = o."id"
    JOIN "Variant" v ON v."id" = oi."variantId"
    JOIN "Product" p ON p."id" = v."productId"
    WHERE o."customerId" = v_order."customerId"
      AND o."id" <> p_order_id
      AND o."orderStatus" <> 'CANCELLED'
      AND o."paymentStatus" <> 'FAILED'
      AND (
        p."isDiscoverySet" = true
        OR LOWER(p."slug") LIKE 'discovery-set%'
        OR LOWER(TRIM(p."name")) = 'discovery set'
      )
    ORDER BY o."createdAt" ASC
    LIMIT 1;

    IF FOUND THEN
      UPDATE "Customer"
      SET "discoveryRewardSourceOrderId" = v_other_disc_order."id",
          "discoveryRewardUnlockedAt" = v_other_disc_order."createdAt",
          "updatedAt" = NOW()
      WHERE "discoveryRewardSourceOrderId" = p_order_id;
    ELSE
      UPDATE "Customer"
      SET "discoveryRewardUnlocked" = false,
          "discoveryRewardSourceOrderId" = NULL,
          "discoveryRewardUnlockedAt" = NULL,
          "updatedAt" = NOW()
      WHERE "discoveryRewardSourceOrderId" = p_order_id
        AND "discoveryRewardRedeemed" = false;
    END IF;
  END IF;

  UPDATE "Order"
  SET "orderStatus" = p_next_status,
      "paymentStatus" = CASE WHEN p_mark_refunded THEN 'REFUNDED'::"PaymentStatus" ELSE "paymentStatus" END,
      "updatedAt" = NOW()
  WHERE "id" = p_order_id;
END;
$$;

NOTIFY pgrst, 'reload schema';

