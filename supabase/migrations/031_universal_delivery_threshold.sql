-- ============================================================================
-- Migration 031: Universal Delivery Charge, Free Threshold & Product Coupons
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Set universal Free Delivery threshold to ₹999 if currently 0 (keeps existing delivery charge)
UPDATE "ShopSettings"
SET "freeDeliveryPaise" = 99900,
    "updatedAt" = NOW()
WHERE "id" = 'default'
  AND COALESCE("freeDeliveryPaise", 0) = 0;

-- 2. Add product-level targeting on Coupons (works alongside applicableCategories)
ALTER TABLE "Coupon"
  ADD COLUMN IF NOT EXISTS "applicableProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

NOTIFY pgrst, 'reload schema';
