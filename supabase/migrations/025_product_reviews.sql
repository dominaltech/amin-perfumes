-- ============================================================================
-- Migration 025: Verified Customer Product Reviews & Home Page Testimonials
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE TABLE IF NOT EXISTS "ProductReview" (
  "id" TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "productId" TEXT REFERENCES "Product"("id") ON DELETE CASCADE,
  "productName" TEXT NOT NULL DEFAULT '',
  "customerId" TEXT REFERENCES "Customer"("id") ON DELETE SET NULL,
  "orderId" TEXT REFERENCES "Order"("id") ON DELETE SET NULL,
  "orderNo" TEXT,
  "reviewerName" TEXT NOT NULL,
  "rating" INTEGER NOT NULL DEFAULT 5 CHECK ("rating" >= 1 AND "rating" <= 5),
  "comment" TEXT NOT NULL,
  "showOnProduct" BOOLEAN NOT NULL DEFAULT true,
  "showOnHome" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "ProductReview_productId_idx"
  ON "ProductReview"("productId");

CREATE INDEX IF NOT EXISTS "ProductReview_showOnHome_idx"
  ON "ProductReview"("showOnHome", "sortOrder");

CREATE INDEX IF NOT EXISTS "ProductReview_customerId_idx"
  ON "ProductReview"("customerId");

CREATE UNIQUE INDEX IF NOT EXISTS "ProductReview_customer_product_unique"
  ON "ProductReview"("customerId", "productId")
  WHERE "customerId" IS NOT NULL AND "productId" IS NOT NULL;

GRANT ALL PRIVILEGES ON TABLE "ProductReview" TO postgres, service_role;
REVOKE ALL ON TABLE "ProductReview" FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';

