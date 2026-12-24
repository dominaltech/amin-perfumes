-- ============================================================================
-- Migration 015: Shiprocket Logistics, Live Surface Rates & Shipment Tracking
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Private server-only token cache (prevents hitting /auth/login across Cloudflare Worker isolates)
CREATE TABLE IF NOT EXISTS "IntegrationToken" (
  "provider" TEXT PRIMARY KEY,
  "token" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ NOT NULL,
  "meta" JSONB,
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE "IntegrationToken" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "IntegrationToken" FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE "IntegrationToken" TO postgres, service_role;

-- 2. Extend ShopSettings with Shiprocket & Default Packed Box Weight/Dimensions
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "shiprocketLiveRatesEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "shiprocketAutoCreateOrder" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "shiprocketSurfaceOnly" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "shiprocketPickupLocation" TEXT NOT NULL DEFAULT 'work',
  ADD COLUMN IF NOT EXISTS "shiprocketPickupPincode" TEXT NOT NULL DEFAULT '413001',
  ADD COLUMN IF NOT EXISTS "shiprocketChannelId" TEXT NOT NULL DEFAULT '13299670',
  ADD COLUMN IF NOT EXISTS "shiprocketDefaultWeightKg" NUMERIC(6,3) NOT NULL DEFAULT 0.500,
  ADD COLUMN IF NOT EXISTS "shiprocketDefaultLengthCm" NUMERIC(6,2) NOT NULL DEFAULT 15.00,
  ADD COLUMN IF NOT EXISTS "shiprocketDefaultBreadthCm" NUMERIC(6,2) NOT NULL DEFAULT 10.00,
  ADD COLUMN IF NOT EXISTS "shiprocketDefaultHeightCm" NUMERIC(6,2) NOT NULL DEFAULT 8.00,
  ADD COLUMN IF NOT EXISTS "shiprocketHsnCode" TEXT NOT NULL DEFAULT '330300';

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ShopSettings_shiprocket_dims_positive'
      AND conrelid = 'public."ShopSettings"'::regclass
  ) THEN
    ALTER TABLE "ShopSettings"
      ADD CONSTRAINT "ShopSettings_shiprocket_dims_positive"
      CHECK (
        "shiprocketDefaultWeightKg" > 0 AND
        "shiprocketDefaultLengthCm" > 0 AND
        "shiprocketDefaultBreadthCm" > 0 AND
        "shiprocketDefaultHeightCm" > 0
      );
  END IF;
END $$;

-- 3. Optional per-variant weight & box dimensions (falls back to ShopSettings defaults)
ALTER TABLE "Variant"
  ADD COLUMN IF NOT EXISTS "weightGrams" INTEGER,
  ADD COLUMN IF NOT EXISTS "lengthCm" NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS "breadthCm" NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS "heightCm" NUMERIC(6,2);

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Variant_shipping_dims_positive'
      AND conrelid = 'public."Variant"'::regclass
  ) THEN
    ALTER TABLE "Variant"
      ADD CONSTRAINT "Variant_shipping_dims_positive"
      CHECK (
        ("weightGrams" IS NULL OR "weightGrams" > 0) AND
        ("lengthCm" IS NULL OR "lengthCm" > 0) AND
        ("breadthCm" IS NULL OR "breadthCm" > 0) AND
        ("heightCm" IS NULL OR "heightCm" > 0)
      );
  END IF;
END $$;

-- 4. Store Shiprocket shipment metadata & live scan checkpoints on Order
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "shiprocketOrderId" BIGINT,
  ADD COLUMN IF NOT EXISTS "shiprocketShipmentId" BIGINT,
  ADD COLUMN IF NOT EXISTS "awbCode" TEXT,
  ADD COLUMN IF NOT EXISTS "courierCompanyId" INTEGER,
  ADD COLUMN IF NOT EXISTS "courierName" TEXT,
  ADD COLUMN IF NOT EXISTS "shiprocketStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "shiprocketStatusCode" INTEGER,
  ADD COLUMN IF NOT EXISTS "shippingRatePaise" INTEGER,
  ADD COLUMN IF NOT EXISTS "estimatedDelivery" TEXT,
  ADD COLUMN IF NOT EXISTS "trackingUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "labelUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "manifestUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "invoiceUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "pickupScheduledAt" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "pickupTokenNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "packageWeightKg" NUMERIC(6,3),
  ADD COLUMN IF NOT EXISTS "packageLengthCm" NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS "packageBreadthCm" NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS "packageHeightCm" NUMERIC(6,2),
  ADD COLUMN IF NOT EXISTS "trackingEvents" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "shiprocketSyncError" TEXT,
  ADD COLUMN IF NOT EXISTS "shiprocketUpdatedAt" TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS "Order_awbCode_idx"
  ON "Order"("awbCode") WHERE "awbCode" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "Order_shiprocketOrderId_idx"
  ON "Order"("shiprocketOrderId") WHERE "shiprocketOrderId" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "Order_shiprocketShipmentId_idx"
  ON "Order"("shiprocketShipmentId") WHERE "shiprocketShipmentId" IS NOT NULL;

-- 5. Store quoted Shiprocket courier details on PaymentSession during checkout
ALTER TABLE "PaymentSession"
  ADD COLUMN IF NOT EXISTS "shippingQuote" JSONB;

NOTIFY pgrst, 'reload schema';
