-- ============================================================================
-- Migration 017: ShipPrime Logistics Integration
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- (Safe to run after 015_shiprocket_integration.sql and 016 bill discounts)
-- ============================================================================

-- 1. Extend ShopSettings with ShipPrime Pickup Warehouse, Couriers & Box Defaults
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "shipprimeLiveRatesEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "shipprimeAutoCreateOrder" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "shipprimeAutoPack" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "shipprimePreferredTpls" TEXT[] NOT NULL DEFAULT ARRAY['XPRESSBEES', 'DTDC', 'SHADOWFAX', 'DELHIVERY'],
  ADD COLUMN IF NOT EXISTS "shipprimePickupName" TEXT NOT NULL DEFAULT 'AMiN PERFUMES',
  ADD COLUMN IF NOT EXISTS "shipprimePickupPhone" TEXT NOT NULL DEFAULT '7020754990',
  ADD COLUMN IF NOT EXISTS "shipprimePickupAddress1" TEXT NOT NULL DEFAULT 'shop no. 5, Rahat Central Park, Kidwai chawk',
  ADD COLUMN IF NOT EXISTS "shipprimePickupAddress2" TEXT NOT NULL DEFAULT 'Siddeshwar Peth',
  ADD COLUMN IF NOT EXISTS "shipprimePickupCity" TEXT NOT NULL DEFAULT 'Solapur',
  ADD COLUMN IF NOT EXISTS "shipprimePickupState" TEXT NOT NULL DEFAULT 'Maharashtra',
  ADD COLUMN IF NOT EXISTS "shipprimePickupPincode" TEXT NOT NULL DEFAULT '413001',
  ADD COLUMN IF NOT EXISTS "shipprimeDefaultWeightGrams" INTEGER NOT NULL DEFAULT 500,
  ADD COLUMN IF NOT EXISTS "shipprimeDefaultLengthCm" NUMERIC(6,2) NOT NULL DEFAULT 15.00,
  ADD COLUMN IF NOT EXISTS "shipprimeDefaultBreadthCm" NUMERIC(6,2) NOT NULL DEFAULT 10.00,
  ADD COLUMN IF NOT EXISTS "shipprimeDefaultHeightCm" NUMERIC(6,2) NOT NULL DEFAULT 8.00,
  ADD COLUMN IF NOT EXISTS "shipprimeHsnCode" TEXT NOT NULL DEFAULT '330300';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ShopSettings_shipprime_dims_positive'
      AND conrelid = 'public."ShopSettings"'::regclass
  ) THEN
    ALTER TABLE "ShopSettings"
      ADD CONSTRAINT "ShopSettings_shipprime_dims_positive"
      CHECK (
        "shipprimeDefaultWeightGrams" > 0 AND
        "shipprimeDefaultLengthCm" > 0 AND
        "shipprimeDefaultBreadthCm" > 0 AND
        "shipprimeDefaultHeightCm" > 0
      );
  END IF;
END $$;

-- 2. Extend Order with ShipPrime identifiers & status tracking
-- (Reuses awbCode, courierName, shippingRatePaise, estimatedDelivery, trackingUrl, labelUrl, packageWeightKg, trackingEvents from 015)
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "shippingProvider" TEXT NOT NULL DEFAULT 'SHIPPRIME',
  ADD COLUMN IF NOT EXISTS "shipprimeOrderId" BIGINT,
  ADD COLUMN IF NOT EXISTS "shipprimeStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "shipprimeZone" TEXT,
  ADD COLUMN IF NOT EXISTS "shipprimeSyncError" TEXT,
  ADD COLUMN IF NOT EXISTS "shipprimeUpdatedAt" TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS "Order_shipprimeOrderId_idx"
  ON "Order"("shipprimeOrderId") WHERE "shipprimeOrderId" IS NOT NULL;

NOTIFY pgrst, 'reload schema';
