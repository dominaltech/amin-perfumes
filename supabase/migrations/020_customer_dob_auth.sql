-- ============================================================================
-- Migration 020: Customer Phone + Date of Birth Auth
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

ALTER TABLE "Customer"
  ADD COLUMN IF NOT EXISTS "dateOfBirth" TEXT;

NOTIFY pgrst, 'reload schema';