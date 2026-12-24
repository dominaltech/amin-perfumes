-- ============================================================================
-- Migration 018: Set Variant Weights (Grams)
-- Run this in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. All Perfumes -> 400 gm
UPDATE "Variant" v
SET "weightGrams" = 400
FROM "Product" p
WHERE v."productId" = p."id"
  AND (
    LOWER(p."name") LIKE '%perfume%'
    OR LOWER(COALESCE(p."concentration", '')) LIKE '%edp%'
    OR LOWER(COALESCE(p."concentration", '')) LIKE '%parfum%'
  )
  AND LOWER(p."name") NOT LIKE '%attar%'
  AND LOWER(p."name") NOT LIKE '%bakhur%'
  AND LOWER(p."name") NOT LIKE '%bakhoor%';

-- 2. Attar bottles -> 12ml: 50gm, 6ml: 30gm, 3ml: 20gm
UPDATE "Variant" v
SET "weightGrams" = CASE
  WHEN LOWER(REPLACE(v."mlSize", ' ', '')) LIKE '%12ml%' THEN 50
  WHEN LOWER(REPLACE(v."mlSize", ' ', '')) LIKE '%6ml%'  THEN 30
  WHEN LOWER(REPLACE(v."mlSize", ' ', '')) LIKE '%3ml%'  THEN 20
  ELSE v."weightGrams"
END
FROM "Product" p
WHERE v."productId" = p."id"
  AND LOWER(p."name") LIKE '%attar%'
  AND (
    LOWER(REPLACE(v."mlSize", ' ', '')) LIKE '%12ml%'
    OR LOWER(REPLACE(v."mlSize", ' ', '')) LIKE '%6ml%'
    OR LOWER(REPLACE(v."mlSize", ' ', '')) LIKE '%3ml%'
  );

-- 3. Bakhur -> Rs 200: 50gm, Rs 300/350: 80gm, Rs 500: 110gm
-- (Variant stores price in paise: Rs 200 = 20000, Rs 300 = 30000, Rs 350 = 35000, Rs 500 = 50000)
UPDATE "Variant" v
SET "weightGrams" = CASE
  WHEN v."pricePaise" = 20000 THEN 50
  WHEN v."pricePaise" IN (30000, 35000) THEN 80
  WHEN v."pricePaise" = 50000 THEN 110
  ELSE v."weightGrams"
END
FROM "Product" p
WHERE v."productId" = p."id"
  AND (
    LOWER(p."name") LIKE '%bakhur%'
    OR LOWER(p."name") LIKE '%bakhoor%'
  )
  AND v."pricePaise" IN (20000, 30000, 35000, 50000);

-- Preview updated weights
SELECT
  p."name",
  v."mlSize",
  (v."pricePaise" / 100.0) AS "priceRs",
  v."weightGrams"
FROM "Variant" v
JOIN "Product" p ON p."id" = v."productId"
ORDER BY p."name", v."pricePaise";
