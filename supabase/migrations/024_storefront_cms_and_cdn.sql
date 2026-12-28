-- ============================================================================
-- Migration 024: Storefront CMS (Categories, Images, Promo Video, Single-ML Toggle) & CDN Egress Fix
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Single-ML vs Multi-ML selector flag on Product
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "isSingleVariant" BOOLEAN NOT NULL DEFAULT false;

-- 2. Editable Category Config & Homepage Promo Video on ShopSettings
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "categoryConfig" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS "promoVideoUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "promoVideoTitle" TEXT NOT NULL DEFAULT 'Crafted for Lasting Presence',
  ADD COLUMN IF NOT EXISTS "promoVideoSubtitle" TEXT NOT NULL DEFAULT 'Concentrated extraits, pure attars & signature scents aged to perfection.',
  ADD COLUMN IF NOT EXISTS "promoVideoLink" TEXT NOT NULL DEFAULT '/products?category=Attar';

-- Seed default categories only if empty
UPDATE "ShopSettings"
SET "categoryConfig" = '[
  {"slug":"Oud","label":"Oud Series","subtitle":"Aged Assam & Cambodi Agarwood","imageUrl":"","sortOrder":1,"isVisible":true},
  {"slug":"Attar","label":"Pure Attar","subtitle":"Concentrated Perfume Oils","imageUrl":"","sortOrder":2,"isVisible":true},
  {"slug":"Men","label":"Men","subtitle":"Woody, Marine & Spicy EDPs","imageUrl":"","sortOrder":3,"isVisible":true},
  {"slug":"Women","label":"Women","subtitle":"Saffron, Rose & Floral Extraits","imageUrl":"","sortOrder":4,"isVisible":true},
  {"slug":"Unisex","label":"Unisex","subtitle":"Signature Musk & Oud Blends","imageUrl":"","sortOrder":5,"isVisible":true},
  {"slug":"Bakhoor","label":"Bakhoor","subtitle":"Home Incense & Brass Burners","imageUrl":"","sortOrder":6,"isVisible":true},
  {"slug":"Gift Sets","label":"Gift Sets","subtitle":"Velvet Coffrets & Discovery Boxes","imageUrl":"","sortOrder":7,"isVisible":true},
  {"slug":"Items","label":"Items","subtitle":"Standalone Luxury Essentials","imageUrl":"","sortOrder":8,"isVisible":true},
  {"slug":"Accessories","label":"Accessories","subtitle":"Atomizers & Crystal Flacons","imageUrl":"","sortOrder":9,"isVisible":true}
]'::jsonb,
"updatedAt" = NOW()
WHERE "id" = 'default'
  AND ("categoryConfig" IS NULL OR jsonb_array_length("categoryConfig") = 0);

-- 3. Migrate all direct Supabase Storage URLs in Product & Banner to Cloudflare CDN (zero Storage egress)
UPDATE "Product"
SET "images" = ARRAY(
  SELECT REPLACE(
    img,
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/',
    'https://cdn.aminperfumes.in/amin-media/'
  )
  FROM unnest("images") AS img
),
"updatedAt" = NOW()
WHERE EXISTS (
  SELECT 1 FROM unnest("images") AS img
  WHERE img LIKE 'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/%'
);

UPDATE "Banner"
SET "image" = REPLACE(
  "image",
  'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/',
  'https://cdn.aminperfumes.in/amin-media/'
)
WHERE "image" LIKE 'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/%';

NOTIFY pgrst, 'reload schema';

