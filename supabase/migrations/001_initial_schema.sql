-- ============================================================
-- AMIN PERFUMES — SUPABASE MIGRATION 001 (INITIAL SCHEMA, RPCs & SEED)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- Future DB changes will be added as 002_*.sql, 003_*.sql, etc.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. ENUMS
DO $$ BEGIN
  CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'ADMIN', 'MANAGER', 'HELPER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OrderStatus" AS ENUM ('PLACED', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "OfflinePaymentMode" AS ENUM ('CASH', 'UPI', 'CARD', 'SPLIT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "StockReason" AS ENUM ('ONLINE_SALE', 'OFFLINE_SALE', 'MANUAL_ADJUST', 'CANCEL_RETURN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "CouponType" AS ENUM ('PERCENT', 'FLAT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "BannerPosition" AS ENUM ('HERO', 'MID_PROMO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. TABLES
CREATE TABLE IF NOT EXISTS "Product" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "slug" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "brand" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "tags" TEXT[] NOT NULL DEFAULT '{}',
  "scentFamily" TEXT NOT NULL,
  "concentration" TEXT NOT NULL,
  "badge" TEXT,
  "rating" DOUBLE PRECISION NOT NULL DEFAULT 4.8,
  "reviewCount" INTEGER NOT NULL DEFAULT 0,
  "description" TEXT NOT NULL,
  "story" TEXT,
  "images" TEXT[] NOT NULL DEFAULT '{}',
  "topNotes" TEXT[] NOT NULL DEFAULT '{}',
  "heartNotes" TEXT[] NOT NULL DEFAULT '{}',
  "baseNotes" TEXT[] NOT NULL DEFAULT '{}',
  "longevity" TEXT,
  "sillage" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "isFeatured" BOOLEAN NOT NULL DEFAULT false,
  "isNewArrival" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Product_category_isActive_idx" ON "Product"("category", "isActive");

CREATE TABLE IF NOT EXISTS "Variant" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "productId" TEXT NOT NULL REFERENCES "Product"("id") ON DELETE CASCADE,
  "mlSize" TEXT NOT NULL,
  "pricePaise" INTEGER NOT NULL,
  "mrpPaise" INTEGER,
  "stock" INTEGER NOT NULL DEFAULT 0,
  "sku" TEXT NOT NULL UNIQUE,
  "lowStockThreshold" INTEGER NOT NULL DEFAULT 8,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Variant_productId_idx" ON "Variant"("productId");
CREATE INDEX IF NOT EXISTS "Variant_sku_idx" ON "Variant"("sku");

CREATE TABLE IF NOT EXISTS "Customer" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL UNIQUE,
  "dobHash" TEXT,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Customer_phone_idx" ON "Customer"("phone");

CREATE TABLE IF NOT EXISTS "Address" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "customerId" TEXT NOT NULL REFERENCES "Customer"("id") ON DELETE CASCADE,
  "label" TEXT NOT NULL DEFAULT 'Home',
  "recipientName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "line1" TEXT NOT NULL,
  "line2" TEXT,
  "city" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "pincode" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Address_customerId_idx" ON "Address"("customerId");

CREATE TABLE IF NOT EXISTS "User" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "name" TEXT NOT NULL,
  "username" TEXT NOT NULL UNIQUE,
  "phone" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'MANAGER',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "failedAttempts" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "User_phone_idx" ON "User"("phone");

CREATE TABLE IF NOT EXISTS "Order" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "orderNo" TEXT NOT NULL UNIQUE,
  "customerId" TEXT NOT NULL REFERENCES "Customer"("id"),
  "subtotalPaise" INTEGER NOT NULL,
  "discountPaise" INTEGER NOT NULL DEFAULT 0,
  "deliveryPaise" INTEGER NOT NULL DEFAULT 0,
  "totalPaise" INTEGER NOT NULL,
  "couponCode" TEXT,
  "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "razorpayOrderId" TEXT UNIQUE,
  "razorpayPaymentId" TEXT,
  "orderStatus" "OrderStatus" NOT NULL DEFAULT 'PLACED',
  "shippingAddress" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Order_customerId_idx" ON "Order"("customerId");
CREATE INDEX IF NOT EXISTS "Order_createdAt_idx" ON "Order"("createdAt");
CREATE INDEX IF NOT EXISTS "Order_orderStatus_idx" ON "Order"("orderStatus");

CREATE TABLE IF NOT EXISTS "OrderItem" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "orderId" TEXT NOT NULL REFERENCES "Order"("id") ON DELETE CASCADE,
  "variantId" TEXT NOT NULL REFERENCES "Variant"("id"),
  "productName" TEXT NOT NULL,
  "mlSize" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "unitPricePaise" INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS "OrderItem_orderId_idx" ON "OrderItem"("orderId");

CREATE TABLE IF NOT EXISTS "Bill" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "billNo" TEXT NOT NULL UNIQUE,
  "idempotencyKey" TEXT NOT NULL UNIQUE,
  "customerId" TEXT REFERENCES "Customer"("id"),
  "customerName" TEXT NOT NULL,
  "customerPhone" TEXT NOT NULL,
  "subtotalPaise" INTEGER NOT NULL,
  "discountPaise" INTEGER NOT NULL DEFAULT 0,
  "totalPaise" INTEGER NOT NULL,
  "paymentMode" "OfflinePaymentMode" NOT NULL,
  "cashAmountPaise" INTEGER,
  "upiAmountPaise" INTEGER,
  "isCancelled" BOOLEAN NOT NULL DEFAULT false,
  "createdById" TEXT NOT NULL REFERENCES "User"("id"),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "Bill_createdById_idx" ON "Bill"("createdById");
CREATE INDEX IF NOT EXISTS "Bill_createdAt_idx" ON "Bill"("createdAt");
CREATE INDEX IF NOT EXISTS "Bill_customerPhone_idx" ON "Bill"("customerPhone");

CREATE TABLE IF NOT EXISTS "BillItem" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "billId" TEXT NOT NULL REFERENCES "Bill"("id") ON DELETE CASCADE,
  "variantId" TEXT NOT NULL REFERENCES "Variant"("id"),
  "productName" TEXT NOT NULL,
  "mlSize" TEXT NOT NULL,
  "sku" TEXT NOT NULL,
  "qty" INTEGER NOT NULL,
  "unitPricePaise" INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS "BillItem_billId_idx" ON "BillItem"("billId");

CREATE TABLE IF NOT EXISTS "StockLedger" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "variantId" TEXT NOT NULL REFERENCES "Variant"("id"),
  "change" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "reason" "StockReason" NOT NULL,
  "refId" TEXT NOT NULL,
  "userId" TEXT REFERENCES "User"("id"),
  "note" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "StockLedger_variantId_idx" ON "StockLedger"("variantId");
CREATE INDEX IF NOT EXISTS "StockLedger_createdAt_idx" ON "StockLedger"("createdAt");

CREATE TABLE IF NOT EXISTS "DeviceToken" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "fcmToken" TEXT NOT NULL UNIQUE,
  "platform" TEXT NOT NULL DEFAULT 'android',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "DeviceToken_userId_idx" ON "DeviceToken"("userId");

CREATE TABLE IF NOT EXISTS "Banner" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "eyebrow" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "subtitle" TEXT NOT NULL,
  "ctaLabel" TEXT NOT NULL DEFAULT 'Shop Now',
  "link" TEXT NOT NULL,
  "image" TEXT NOT NULL,
  "theme" TEXT NOT NULL DEFAULT 'dark',
  "position" "BannerPosition" NOT NULL DEFAULT 'HERO',
  "startDate" TIMESTAMPTZ NOT NULL,
  "endDate" TIMESTAMPTZ NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 1,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "Coupon" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "code" TEXT NOT NULL UNIQUE,
  "description" TEXT NOT NULL DEFAULT '',
  "type" "CouponType" NOT NULL,
  "value" INTEGER NOT NULL,
  "minOrder" INTEGER NOT NULL DEFAULT 0,
  "usageCount" INTEGER NOT NULL DEFAULT 0,
  "expiryDate" TIMESTAMPTZ NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "ShopSettings" (
  "id" TEXT PRIMARY KEY DEFAULT 'default',
  "shopName" TEXT NOT NULL DEFAULT 'AMIN Perfumes',
  "tagline" TEXT NOT NULL DEFAULT 'Artisanal Indian Oud, Pure Attars & Fine Fragrances',
  "address" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "gstin" TEXT NOT NULL,
  "invoiceFooter" TEXT NOT NULL,
  "deliveryChargePaise" INTEGER NOT NULL DEFAULT 9900,
  "freeDeliveryPaise" INTEGER NOT NULL DEFAULT 99900,
  "lowStockDefault" INTEGER NOT NULL DEFAULT 8,
  "helperCanDiscount" BOOLEAN NOT NULL DEFAULT false,
  "managerPermissions" JSONB NOT NULL DEFAULT '{
    "canViewAnalytics": false,
    "canViewTotalSales": false,
    "canViewPrices": false,
    "canViewReports": false,
    "canManageProducts": true,
    "canManageStock": true,
    "canManageOrders": true,
    "canViewBills": true,
    "canViewCustomers": true,
    "canManageMarketing": false,
    "canApplyDiscounts": false
  }'::jsonb,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId" TEXT NOT NULL REFERENCES "User"("id"),
  "action" TEXT NOT NULL,
  "entity" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "details" JSONB,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- 3. ATOMIC TRANSACTION RPC FUNCTIONS (Called from Vercel API Routes via service_role)

-- 3A. Atomic Stock Adjustment
CREATE OR REPLACE FUNCTION adjust_stock_tx(
  p_variant_id TEXT,
  p_delta INTEGER,
  p_reason "StockReason",
  p_ref_id TEXT,
  p_user_id TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL
)
RETURNS TABLE ("variantId" TEXT, "stock" INTEGER, "ledgerId" TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_curr INTEGER;
  v_next INTEGER;
  v_ledger_id TEXT;
BEGIN
  SELECT v."stock" INTO v_curr
  FROM "Variant" v
  WHERE v."id" = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Variant % not found', p_variant_id;
  END IF;

  v_next := v_curr + p_delta;
  IF v_next < 0 THEN
    RAISE EXCEPTION 'Insufficient stock (available: %)', v_curr;
  END IF;

  UPDATE "Variant"
  SET "stock" = v_next, "updatedAt" = NOW()
  WHERE "id" = p_variant_id;

  INSERT INTO "StockLedger" ("variantId", "change", "balanceAfter", "reason", "refId", "userId", "note")
  VALUES (p_variant_id, p_delta, v_next, p_reason, p_ref_id, p_user_id, p_note)
  RETURNING "id" INTO v_ledger_id;

  RETURN QUERY SELECT p_variant_id, v_next, v_ledger_id;
END;
$$;

-- 3B. Atomic Online Order Creation (with stock deduction & coupon accounting)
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

-- 3C. Atomic Idempotent Offline Counter Bill Creation
CREATE OR REPLACE FUNCTION create_offline_bill_tx(
  p_idempotency_key TEXT,
  p_user_id TEXT,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_items JSONB,
  p_discount_paise INTEGER,
  p_payment_mode "OfflinePaymentMode",
  p_cash_amount_paise INTEGER DEFAULT NULL,
  p_upi_amount_paise INTEGER DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing_bill_id TEXT;
  v_bill_id TEXT;
  v_bill_no TEXT;
  v_customer_id TEXT := NULL;
  v_clean_phone TEXT;
  v_item JSONB;
  v_variant RECORD;
  v_qty INTEGER;
  v_subtotal_paise INTEGER := 0;
  v_discount_clamped INTEGER := 0;
  v_total_paise INTEGER := 0;
  v_next_stock INTEGER;
BEGIN
  SELECT b."id" INTO v_existing_bill_id
  FROM "Bill" b
  WHERE b."idempotencyKey" = p_idempotency_key;
  IF FOUND THEN
    RETURN v_existing_bill_id;
  END IF;

  v_clean_phone := RIGHT(REGEXP_REPLACE(COALESCE(p_customer_phone, ''), '\D', '', 'g'), 10);
  IF LENGTH(v_clean_phone) = 10 THEN
    INSERT INTO "Customer" ("name", "phone")
    VALUES (COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Walk-in Guest'), v_clean_phone)
    ON CONFLICT ("phone") DO NOTHING;

    SELECT c."id" INTO v_customer_id FROM "Customer" c WHERE c."phone" = v_clean_phone;
  END IF;

  -- First pass: lock variants, verify stock, compute server subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'qty')::INTEGER;
    SELECT v."id", v."stock", v."pricePaise", p."name" AS product_name, v."mlSize"
    INTO v_variant
    FROM "Variant" v
    JOIN "Product" p ON p."id" = v."productId"
    WHERE v."id" = (v_item->>'variantId')
    FOR UPDATE OF v;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Variant % not found', (v_item->>'variantId');
    END IF;
    IF v_variant."stock" < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (%). Available: %', v_variant.product_name, v_variant."mlSize", v_variant."stock";
    END IF;

    v_subtotal_paise := v_subtotal_paise + (v_variant."pricePaise" * v_qty);
  END LOOP;

  v_discount_clamped := LEAST(v_subtotal_paise, GREATEST(0, COALESCE(p_discount_paise, 0)));
  v_total_paise := GREATEST(0, v_subtotal_paise - v_discount_clamped);
  v_bill_no := 'BILL-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(FLOOR(100 + RANDOM() * 900)::TEXT, 3, '0') || '-' || RIGHT(EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT, 4);

  INSERT INTO "Bill" (
    "billNo", "idempotencyKey", "customerId", "customerName", "customerPhone",
    "subtotalPaise", "discountPaise", "totalPaise", "paymentMode",
    "cashAmountPaise", "upiAmountPaise", "createdById"
  )
  VALUES (
    v_bill_no, p_idempotency_key, v_customer_id,
    COALESCE(NULLIF(TRIM(p_customer_name), ''), 'Walk-in Guest'),
    COALESCE(NULLIF(v_clean_phone, ''), COALESCE(p_customer_phone, 'Walk-in')),
    v_subtotal_paise, v_discount_clamped, v_total_paise, p_payment_mode,
    p_cash_amount_paise, p_upi_amount_paise, p_user_id
  )
  RETURNING "id" INTO v_bill_id;

  -- Second pass: deduct stock, insert BillItem & StockLedger
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item->>'qty')::INTEGER;
    SELECT v."id", v."stock", v."mlSize", v."sku", v."pricePaise", p."name" AS product_name
    INTO v_variant
    FROM "Variant" v
    JOIN "Product" p ON p."id" = v."productId"
    WHERE v."id" = (v_item->>'variantId');

    v_next_stock := v_variant."stock" - v_qty;

    UPDATE "Variant" SET "stock" = v_next_stock, "updatedAt" = NOW() WHERE "id" = v_variant."id";

    INSERT INTO "BillItem" ("billId", "variantId", "productName", "mlSize", "sku", "qty", "unitPricePaise")
    VALUES (v_bill_id, v_variant."id", v_variant.product_name, v_variant."mlSize", v_variant."sku", v_qty, v_variant."pricePaise");

    INSERT INTO "StockLedger" ("variantId", "change", "balanceAfter", "reason", "refId", "userId", "note")
    VALUES (v_variant."id", -v_qty, v_next_stock, 'OFFLINE_SALE', v_bill_no, p_user_id, 'Counter POS sale (' || p_payment_mode::TEXT || ')');
  END LOOP;

  RETURN v_bill_id;
END;
$$;

-- 3D. Atomic Order Status / Cancel / Refund Stock Restore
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
  END IF;

  UPDATE "Order"
  SET "orderStatus" = p_next_status,
      "paymentStatus" = CASE WHEN p_mark_refunded THEN 'REFUNDED'::"PaymentStatus" ELSE "paymentStatus" END,
      "updatedAt" = NOW()
  WHERE "id" = p_order_id;
END;
$$;

-- 3E. Atomic Offline Bill Cancel & Stock Restore
CREATE OR REPLACE FUNCTION cancel_bill_tx(
  p_bill_id TEXT,
  p_user_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_bill RECORD;
  v_item RECORD;
  v_next_stock INTEGER;
BEGIN
  SELECT * INTO v_bill FROM "Bill" WHERE "id" = p_bill_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Bill % not found', p_bill_id;
  END IF;

  IF v_bill."isCancelled" THEN
    RETURN;
  END IF;

  FOR v_item IN SELECT * FROM "BillItem" WHERE "billId" = p_bill_id
  LOOP
    UPDATE "Variant"
    SET "stock" = "stock" + v_item."qty", "updatedAt" = NOW()
    WHERE "id" = v_item."variantId"
    RETURNING "stock" INTO v_next_stock;

    INSERT INTO "StockLedger" ("variantId", "change", "balanceAfter", "reason", "refId", "userId", "note")
    VALUES (v_item."variantId", v_item."qty", v_next_stock, 'CANCEL_RETURN', v_bill."billNo", p_user_id, 'Stock restored on counter bill cancellation');
  END LOOP;

  UPDATE "Bill" SET "isCancelled" = true WHERE "id" = p_bill_id;
END;
$$;

-- 4. SUPABASE STORAGE BUCKET FOR PRODUCT & BANNER IMAGES
INSERT INTO storage.buckets (id, name, public)
VALUES ('amin-media', 'amin-media', true)
ON CONFLICT (id) DO NOTHING;

-- 5. INITIAL SEED DATA (Admin, Manager, ShopSettings)
-- Default Admin login:   username = admin.amin   | password = AminAdmin@2026
-- Default Manager login: username = manager.amin | password = Manager@2026
INSERT INTO "User" ("id", "name", "username", "phone", "passwordHash", "role", "isActive")
VALUES
  (
    'usr-admin-1',
    'Amin Khan (Admin)',
    'admin.amin',
    '9820155410',
    crypt('AminAdmin@2026', gen_salt('bf', 12)),
    'ADMIN',
    true
  ),
  (
    'usr-manager-1',
    'Imran Shaikh (Manager)',
    'manager.amin',
    '9820991102',
    crypt('Manager@2026', gen_salt('bf', 12)),
    'MANAGER',
    true
  )
ON CONFLICT ("username") DO NOTHING;

INSERT INTO "ShopSettings" (
  "id", "shopName", "tagline", "address", "phone", "email", "gstin", "invoiceFooter",
  "deliveryChargePaise", "freeDeliveryPaise", "lowStockDefault", "helperCanDiscount"
)
VALUES (
  'default',
  'AMIN Perfumes',
  'Artisanal Indian Oud, Pure Attars & Fine Fragrances',
  '42 Heritage Colaba Causeway, Near Taj Mahal Palace, Mumbai 400001',
  '+91 98201 55410',
  'concierge@aminperfumes.in',
  '27AABCA8942K1Z5',
  'Thank you for choosing AMIN Perfumes. Pure concentrated attars & fine EDPs crafted in small batches.',
  9900,
  99900,
  8,
  false
)
ON CONFLICT ("id") DO NOTHING;

-- 6. SUPABASE REALTIME PUBLICATION (idempotent)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE "Variant", "Order", "Bill", "ShopSettings";
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

