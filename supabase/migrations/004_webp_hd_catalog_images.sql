-- ============================================================
-- AMIN PERFUMES — SUPABASE MIGRATION 004 (ULTRA-HD WEBP BUCKET IMAGES)
-- Run ONLY this file in Supabase Dashboard -> SQL Editor -> New Query
-- Updates seeded Banner & Product images to high-compression crisp .webp files
-- ============================================================

UPDATE "Banner"
SET "image" = regexp_replace("image", '\.jpg$', '.webp')
WHERE "image" LIKE 'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/%.jpg';

UPDATE "Product"
SET "images" = ARRAY(
  SELECT regexp_replace(img, '\.jpg$', '.webp')
  FROM unnest("images") AS img
),
"updatedAt" = NOW()
WHERE EXISTS (
  SELECT 1 FROM unnest("images") AS img
  WHERE img LIKE 'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/%.jpg'
);
