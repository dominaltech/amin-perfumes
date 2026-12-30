-- ============================================================================
-- Migration 027: Categories CRUD Support, Unisex -> Perfumes,
--                Per-Product Free Delivery Toggle, and Top Notes Library
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Add per-product "Show Free Delivery Across India" toggle
ALTER TABLE "Product"
  ADD COLUMN IF NOT EXISTS "showFreeDelivery" BOOLEAN NOT NULL DEFAULT false;

-- 2. Convert existing "Unisex" products and tags to "Perfumes"
UPDATE "Product"
SET "category" = 'Perfumes',
    "updatedAt" = NOW()
WHERE LOWER(TRIM("category")) = 'unisex';

UPDATE "Product"
SET "tags" = ARRAY(
  SELECT DISTINCT CASE
    WHEN LOWER(TRIM(t)) = 'unisex' THEN 'Perfumes'
    ELSE t
  END
  FROM unnest(COALESCE("tags", ARRAY[]::text[])) AS t
),
"updatedAt" = NOW()
WHERE EXISTS (
  SELECT 1
  FROM unnest(COALESCE("tags", ARRAY[]::text[])) AS t
  WHERE LOWER(TRIM(t)) = 'unisex'
);

-- Enable Free Delivery Across India badge by default for Perfume category products
UPDATE "Product"
SET "showFreeDelivery" = true,
    "updatedAt" = NOW()
WHERE LOWER(TRIM("category")) IN ('perfume', 'perfumes');

-- 3. Convert "Unisex" category entry in ShopSettings.categoryConfig -> "Perfumes"
UPDATE "ShopSettings"
SET "categoryConfig" = (
  SELECT jsonb_agg(
    CASE
      WHEN LOWER(TRIM(elem->>'slug')) = 'unisex' THEN
        jsonb_build_object(
          'slug', 'Perfumes',
          'label', 'Perfumes',
          'subtitle', COALESCE(NULLIF(elem->>'subtitle', ''), 'Signature Luxury Eau de Parfums'),
          'imageUrl', COALESCE(elem->>'imageUrl', ''),
          'sortOrder', COALESCE((elem->>'sortOrder')::int, 5),
          'isVisible', COALESCE((elem->>'isVisible')::boolean, true)
        )
      ELSE elem
    END
    ORDER BY COALESCE((elem->>'sortOrder')::int, 999)
  )
  FROM jsonb_array_elements(COALESCE("categoryConfig", '[]'::jsonb)) AS elem
),
"updatedAt" = NOW()
WHERE "id" = 'default'
  AND jsonb_typeof("categoryConfig") = 'array'
  AND jsonb_array_length("categoryConfig") > 0
  AND EXISTS (
    SELECT 1
    FROM jsonb_array_elements("categoryConfig") AS elem
    WHERE LOWER(TRIM(elem->>'slug')) = 'unisex'
  );

-- 4. Store editable Top Notes dropdown library on ShopSettings
ALTER TABLE "ShopSettings"
  ADD COLUMN IF NOT EXISTS "topNoteOptions" TEXT[] NOT NULL DEFAULT ARRAY[
    'Saffron',
    'Bergamot',
    'Calabrian Bergamot',
    'Sicilian Lemon',
    'Mandarin Orange',
    'Blood Orange',
    'Grapefruit',
    'Yuzu',
    'Neroli',
    'Pink Pepper',
    'Black Pepper',
    'Cardamom',
    'Cinnamon',
    'Clove',
    'Nutmeg',
    'Fresh Ginger',
    'Lavender',
    'Rosemary',
    'Clary Sage',
    'Peppermint',
    'Juniper Berry',
    'Green Apple',
    'Pineapple',
    'Blackcurrant',
    'Peach',
    'Pear',
    'Plum',
    'Fig',
    'Taif Rose',
    'Damask Rose',
    'Jasmine',
    'Frankincense (Olibanum)',
    'Elemi',
    'Cypriol (Nagarmotha)',
    'Sea Salt',
    'Aldehydes'
  ]::text[];

NOTIFY pgrst, 'reload schema';

