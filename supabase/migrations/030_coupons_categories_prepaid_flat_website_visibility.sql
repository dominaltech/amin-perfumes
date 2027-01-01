-- ============================================================================
-- Migration 030: Category-Specific Coupons, Prepaid Flat Discount & Product Website Toggle
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Category-specific targeting on Coupons (empty array = valid for all categories)
ALTER TABLE "Coupon"
  ADD COLUMN IF NOT EXISTS "applicableCategories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- 2. Prepaid online discount mode: PERCENT vs FLAT (amount in paise)
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "prepaidDiscountType" TEXT NOT NULL DEFAULT 'PERCENT',
  ADD COLUMN IF NOT EXISTS "prepaidDiscountFlatPaise" INTEGER NOT NULL DEFAULT 0;

-- 3. Separate "Show on Website" visibility toggle from CRM POS isActive
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "showOnWebsite" BOOLEAN NOT NULL DEFAULT true;

UPDATE "Product"
SET "showOnWebsite" = COALESCE("isActive", true)
WHERE "showOnWebsite" IS DISTINCT FROM COALESCE("isActive", true);

NOTIFY pgrst, 'reload schema';

