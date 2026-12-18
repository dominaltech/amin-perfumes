-- ============================================================================
-- Migration 014: Admin Login Account (id: yahya, pass: 111111)
-- Uses exact plaintext password in "User"."passwordHash"
-- ============================================================================

INSERT INTO "User" (
  "name",
  "username",
  "phone",
  "passwordHash",
  "role",
  "isActive",
  "failedAttempts",
  "lockedUntil",
  "updatedAt"
)
VALUES (
  'Yahya Admin',
  'yahya',
  '9307426215',
  '111111',
  'ADMIN',
  true,
  0,
  NULL,
  NOW()
)
ON CONFLICT ("username") DO UPDATE SET
  "passwordHash" = '111111',
  "role" = 'ADMIN',
  "isActive" = true,
  "failedAttempts" = 0,
  "lockedUntil" = NULL,
  "updatedAt" = NOW();

NOTIFY pgrst, 'reload schema';

