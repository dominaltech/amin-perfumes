-- ============================================================================
-- Migration 019: Cash on Delivery (COD), Prepaid Discount & Partial Advance
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Extend ShopSettings with COD & Prepaid Pricing controls
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "codEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "prepaidDiscountPercent" NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "codExtraChargePaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "codAdvanceAmountPaise" INTEGER NOT NULL DEFAULT 0;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ShopSettings_cod_settings_valid'
      AND conrelid = 'public."ShopSettings"'::regclass
  ) THEN
    ALTER TABLE "ShopSettings"
      ADD CONSTRAINT "ShopSettings_cod_settings_valid"
      CHECK (
        "prepaidDiscountPercent" >= 0 AND "prepaidDiscountPercent" <= 50 AND
        "codExtraChargePaise" >= 0 AND
        "codAdvanceAmountPaise" >= 0
      );
  END IF;
END $$;

-- 2. Extend Order with payment mode split tracking
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "paymentMode" TEXT NOT NULL DEFAULT 'PREPAID',
  ADD COLUMN IF NOT EXISTS "advancePaidPaise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "codBalancePaise" INTEGER NOT NULL DEFAULT 0;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Order_payment_mode_valid'
      AND conrelid = 'public."Order"'::regclass
  ) THEN
    ALTER TABLE "Order"
      ADD CONSTRAINT "Order_payment_mode_valid"
      CHECK ("paymentMode" IN ('PREPAID', 'COD', 'PARTIAL_COD'));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
