-- ============================================================================
-- Migration 013: Cashfree Payment Sessions + Admin Web Push Notifications
-- ============================================================================

-- 1. PaymentSession table tracks checkout attempts from STARTED -> PAID / INCOMPLETE / FAILED
CREATE TABLE IF NOT EXISTS "PaymentSession" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "cashfreeOrderId" TEXT NOT NULL UNIQUE,
  "cfOrderId" TEXT,
  "paymentSessionId" TEXT,
  "cfPaymentId" TEXT,
  "customerId" TEXT REFERENCES "Customer"("id") ON DELETE SET NULL,
  "customerName" TEXT NOT NULL,
  "customerPhone" TEXT NOT NULL,
  "shippingAddress" JSONB NOT NULL,
  "items" JSONB NOT NULL,
  "couponCode" TEXT,
  "subtotalPaise" INTEGER NOT NULL,
  "discountPaise" INTEGER NOT NULL DEFAULT 0,
  "deliveryPaise" INTEGER NOT NULL DEFAULT 0,
  "totalPaise" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'STARTED'
    CHECK ("status" IN ('STARTED', 'INCOMPLETE', 'FAILED', 'PAID')),
  "failureReason" TEXT,
  "orderId" TEXT REFERENCES "Order"("id") ON DELETE SET NULL,
  "notifiedStartedAt" TIMESTAMPTZ,
  "notifiedIncompleteAt" TIMESTAMPTZ,
  "notifiedPaidAt" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "PaymentSession_status_idx" ON "PaymentSession"("status");
CREATE INDEX IF NOT EXISTS "PaymentSession_createdAt_idx" ON "PaymentSession"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "PaymentSession_customerId_idx" ON "PaymentSession"("customerId");

-- 2. Admin Web Push Browser Subscriptions (VAPID)
CREATE TABLE IF NOT EXISTS "AdminPushSubscription" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "endpoint" TEXT NOT NULL UNIQUE,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "userId" TEXT REFERENCES "User"("id") ON DELETE CASCADE,
  "userAgent" TEXT,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "AdminPushSubscription_userId_idx" ON "AdminPushSubscription"("userId");

-- 3. Persistent Admin Notification Inbox (Payment Started / Incomplete / Paid / Order Events)
CREATE TABLE IF NOT EXISTS "AdminNotification" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "url" TEXT NOT NULL DEFAULT '/orders',
  "cashfreeOrderId" TEXT,
  "orderId" TEXT,
  "customerName" TEXT,
  "customerPhone" TEXT,
  "amountPaise" INTEGER,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "AdminNotification_createdAt_idx" ON "AdminNotification"("createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AdminNotification_isRead_idx" ON "AdminNotification"("isRead");

GRANT ALL PRIVILEGES ON TABLE "PaymentSession" TO postgres, service_role;
GRANT ALL PRIVILEGES ON TABLE "AdminPushSubscription" TO postgres, service_role;
GRANT ALL PRIVILEGES ON TABLE "AdminNotification" TO postgres, service_role;

NOTIFY pgrst, 'reload schema';
