-- ============================================================================
-- Migration 026: Free Delivery Across India + Discovery Set One-Time Buyer Reward
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Flag Discovery Set products cleanly (uploaded from Admin Discovery Set section)
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "isDiscoverySet" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Product"
SET "isDiscoverySet" = true
WHERE LOWER("slug") LIKE 'discovery-set%'
   OR LOWER(TRIM("name")) = 'discovery set';

-- 2. Storefront Discovery Reward rules & Free Delivery defaults on ShopSettings
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "discoveryRewardEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "discoveryRewardType" TEXT NOT NULL DEFAULT 'FLAT',
  ADD COLUMN IF NOT EXISTS "discoveryRewardValue" INTEGER NOT NULL DEFAULT 499;

UPDATE "ShopSettings"
SET "deliveryChargePaise" = 0,
    "freeDeliveryPaise" = 0,
    "shipprimeLiveRatesEnabled" = false,
    "updatedAt" = NOW()
WHERE "id" = 'default';

-- 3. Track one-time Discovery Set discount per Customer (unique 10-digit phone account)
ALTER TABLE "Customer"
  ADD COLUMN IF NOT EXISTS "discoveryRewardUnlocked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "discoveryRewardSourceOrderId" TEXT REFERENCES "Order"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "discoveryRewardUnlockedAt" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "discoveryRewardRedeemed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "discoveryRewardRedeemedOrderId" TEXT REFERENCES "Order"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "discoveryRewardRedeemedAt" TIMESTAMPTZ;

-- 4. Track Discovery Reward discount breakdown on Order & PaymentSession
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "discoveryDiscountPaise" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "PaymentSession"
  ADD COLUMN IF NOT EXISTS "discoveryDiscountPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "discoveryRewardApplied" BOOLEAN NOT NULL DEFAULT false;

-- 5. Backfill existing buyers who previously ordered the Discovery Set
WITH eligible_buyers AS (
  SELECT DISTINCT ON (o."customerId")
    o."customerId",
    o."id" AS order_id,
    o."createdAt" AS order_time
  FROM "Order" o
  JOIN "OrderItem" oi ON oi."orderId" = o."id"
  JOIN "Variant" v ON v."id" = oi."variantId"
  JOIN "Product" p ON p."id" = v."productId"
  WHERE o."orderStatus" <> 'CANCELLED'
    AND o."paymentStatus" <> 'FAILED'
    AND (
      p."isDiscoverySet" = true
      OR LOWER(p."slug") LIKE 'discovery-set%'
      OR LOWER(TRIM(p."name")) = 'discovery set'
    )
  ORDER BY o."customerId", o."createdAt" ASC
)
UPDATE "Customer" c
SET "discoveryRewardUnlocked" = true,
    "discoveryRewardSourceOrderId" = eb.order_id,
    "discoveryRewardUnlockedAt" = eb.order_time
FROM eligible_buyers eb
WHERE c."id" = eb."customerId"
  AND c."discoveryRewardRedeemed" = false
  AND c."discoveryRewardUnlocked" = false;

NOTIFY pgrst, 'reload schema';
