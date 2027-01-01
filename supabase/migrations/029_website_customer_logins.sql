-- ============================================================================
-- Migration 029: Dedicated WebsiteCustomer Table & Unlimited Login Attempts
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Dedicated table tracking every customer account registered / logged in on the Website
CREATE TABLE IF NOT EXISTS "WebsiteCustomer" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "customerId" TEXT REFERENCES "Customer"("id") ON DELETE SET NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL UNIQUE,
  "dateOfBirth" TEXT,
  "dobCode" TEXT,
  "lastAction" TEXT NOT NULL DEFAULT 'LOGIN',
  "loginCount" INTEGER NOT NULL DEFAULT 1,
  "lastLoginAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "WebsiteCustomer_phone_idx"
  ON "WebsiteCustomer"("phone");

CREATE INDEX IF NOT EXISTS "WebsiteCustomer_lastLoginAt_idx"
  ON "WebsiteCustomer"("lastLoginAt" DESC);

CREATE INDEX IF NOT EXISTS "WebsiteCustomer_customerId_idx"
  ON "WebsiteCustomer"("customerId");

ALTER TABLE "WebsiteCustomer" ENABLE ROW LEVEL SECURITY;

-- 2. Backfill existing Website-registered accounts from Customer (those with dobHash set)
INSERT INTO "WebsiteCustomer" (
  "customerId",
  "name",
  "phone",
  "dateOfBirth",
  "dobCode",
  "lastAction",
  "loginCount",
  "lastLoginAt",
  "createdAt",
  "updatedAt"
)
SELECT
  c."id",
  COALESCE(NULLIF(TRIM(c."name"), ''), 'Customer'),
  c."phone",
  CASE
    WHEN c."dobHash" ~ '^\d{6}$' THEN
      SUBSTRING(c."dobHash" FROM 1 FOR 2) || '/' || SUBSTRING(c."dobHash" FROM 3 FOR 2) || '/' ||
      CASE
        WHEN SUBSTRING(c."dobHash" FROM 5 FOR 2)::int > (EXTRACT(YEAR FROM NOW())::int % 100)
          THEN '19' || SUBSTRING(c."dobHash" FROM 5 FOR 2)
        ELSE '20' || SUBSTRING(c."dobHash" FROM 5 FOR 2)
      END
    ELSE c."dateOfBirth"
  END,
  CASE WHEN c."dobHash" ~ '^\d{6}$' THEN c."dobHash" ELSE NULL END,
  'REGISTER',
  1,
  COALESCE(c."updatedAt", c."createdAt", NOW()),
  COALESCE(c."createdAt", NOW()),
  NOW()
FROM "Customer" c
WHERE c."dobHash" IS NOT NULL
ON CONFLICT ("phone") DO NOTHING;

-- 3. Clear any legacy 5-attempt locks on Customer accounts
UPDATE "Customer"
SET "failedAttempts" = 0,
    "lockedUntil" = NULL
WHERE "failedAttempts" <> 0 OR "lockedUntil" IS NOT NULL;

NOTIFY pgrst, 'reload schema';

