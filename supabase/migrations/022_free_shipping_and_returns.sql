-- ============================================================================
-- Migration 022: Per-Product Free Shipping & Return Tracking
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "freeShipping" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "returnRequestedAt" TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS "returnAwb" TEXT;

NOTIFY pgrst, 'reload schema';
