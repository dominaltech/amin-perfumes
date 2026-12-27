-- ============================================================================
-- Migration 021: Multiple Location API Keys (Auto-Rotation)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "locationApiKeys" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

NOTIFY pgrst, 'reload schema';
