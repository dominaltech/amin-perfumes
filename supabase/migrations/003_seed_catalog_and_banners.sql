-- ============================================================
-- AMIN PERFUMES — SUPABASE MIGRATION 003 (BANNERS, 4 FLAGSHIP PRODUCTS & COUPONS)
-- Run ONLY this file in Supabase Dashboard -> SQL Editor -> New Query
-- Uses public perfume photography stored in Supabase Storage bucket "amin-media"
-- ============================================================

-- 1. HERO SLIDER BANNERS (6 slides) + MID_PROMO HERITAGE SHOWCASE
INSERT INTO "Banner" (
  "id", "eyebrow", "title", "subtitle", "ctaLabel", "link", "image",
  "theme", "position", "startDate", "endDate", "sortOrder", "isActive"
)
VALUES
  (
    'bn-1',
    'The Art of',
    'Gifting',
    'Fragrances For Every Occasion.',
    'Shop Now',
    '/products?category=Gift+Sets',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-gifting-emerald.jpg',
    'dark',
    'HERO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    1,
    true
  ),
  (
    'bn-2',
    'The Art of',
    'Sovereign Oud',
    'Aged Assam Agarwood & Concentrated Oils.',
    'Shop Now',
    '/products?category=Oud',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-oud.jpg',
    'dark',
    'HERO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    2,
    true
  ),
  (
    'bn-3',
    'Reserve Edition',
    'For Him',
    'Crisp Bergamot, Sea Salt & Atlas Cedar.',
    'Shop Now',
    '/products?category=Men',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-men-reserve.jpg',
    'dark',
    'HERO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    3,
    true
  ),
  (
    'bn-4',
    'Signature Collection',
    'Saffron & Rose',
    'Luminous Damask Rose & Golden Amber.',
    'Shop Now',
    '/products?category=Women',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-attar.jpg',
    'light',
    'HERO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    4,
    true
  ),
  (
    'bn-5',
    'Sacred Home Rituals',
    'Royal Bakhoor',
    'Hand-Carved Brass Burners & Agarwood Incense.',
    'Shop Now',
    '/products?category=Bakhoor',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-bakhoor-ritual.jpg',
    'dark',
    'HERO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    5,
    true
  ),
  (
    'bn-6',
    'Artisanal Heritage',
    'Pure Attars',
    'Traditional Copper Deg Distillation Since 1978.',
    'Shop Now',
    '/products?category=Attar',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/heritage-craft.jpg',
    'dark',
    'HERO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    6,
    true
  ),
  (
    'bn-7',
    'ARTISANAL DISTILLATION SINCE 1978',
    'From Copper Degs to Crystal Flacons',
    'Discover traditional steam-distilled Kannauj attars and pure Dahn Al Oudh crafted with pure botanical extracts.',
    'Discover Pure Attars',
    '/products?category=Attar',
    'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/heritage-craft.jpg',
    'dark',
    'MID_PROMO',
    '2026-01-01T00:00:00Z',
    '2027-12-31T23:59:59Z',
    7,
    true
  )
ON CONFLICT ("id") DO NOTHING;

-- 2. FOUR FLAGSHIP SAMPLE PRODUCTS + VARIANTS + STOCK LEDGER
INSERT INTO "Product" (
  "id", "slug", "name", "brand", "category", "tags", "scentFamily", "concentration",
  "badge", "rating", "reviewCount", "description", "story", "images",
  "topNotes", "heartNotes", "baseNotes", "longevity", "sillage",
  "isActive", "isFeatured", "isNewArrival"
)
VALUES
  (
    'prod-1',
    'sultan-al-oudh-elixir',
    'Sultan Al Oudh Elixir',
    'AMIN Signature',
    'Oud',
    ARRAY['Oud', 'Men', 'Unisex', 'Gift Sets'],
    'Oud & Woody',
    'Extrait de Parfum',
    'PURE OUD',
    4.9,
    214,
    'A commanding smoky-amber oud composition opening with warm Kashmiri saffron and nutmeg over aged Assam agarwood and velvety labdanum.',
    'Distilled in small heritage batches and rested for 90 days in smoked oak, Sultan Al Oudh delivers royal projection from dusk till dawn.',
    ARRAY[
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/products/prod-oud-elixir.jpg',
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-oud.jpg'
    ],
    ARRAY['Kashmiri Saffron', 'Black Pepper', 'Bergamot'],
    ARRAY['Aged Assam Oud', 'Taif Rose', 'Incense'],
    ARRAY['Golden Amber', 'Mysore Sandalwood', 'Leather'],
    '12-14 Hours',
    'Heavy',
    true,
    true,
    true
  ),
  (
    'prod-2',
    'royal-mukhallat-attar',
    'Royal Mukhallat Attar',
    'AMIN Heritage Attars',
    'Attar',
    ARRAY['Attar', 'Oud', 'Unisex'],
    'Amber & Spicy',
    'Concentrated Perfume Oil',
    'PURE OIL',
    4.9,
    342,
    'Traditional concentrated perfume oil blending Kannauj rose otto, honeyed ambergris accord, and aged sandalwood.',
    'Housed in a handcrafted filigree crystal decanter with a precision glass dipper — just two drops last effortlessly through festive evenings.',
    ARRAY[
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/products/prod-royal-attar.jpg',
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/heritage-craft.jpg'
    ],
    ARRAY['Saffron', 'Cardamom', 'Orange Blossom'],
    ARRAY['Kannauj Rose', 'Honeyed Amber', 'Olibanum'],
    ARRAY['Sandalwood', 'Dahn Al Oudh', 'White Musk'],
    '14+ Hours',
    'Intimate to Strong',
    true,
    true,
    true
  ),
  (
    'prod-3',
    'zarah-saffron-rose-edp',
    'Zarah Saffron & Rose',
    'AMIN Couture',
    'Women',
    ARRAY['Women', 'Gift Sets'],
    'Floral & Rose',
    'Eau de Parfum',
    'BESTSELLER',
    4.8,
    189,
    'Dewy Damascus rose petals draped in warm spiced saffron, luscious lychee, and cashmere woods for luminous everyday elegance.',
    'Inspired by twilight gardens in Udaipur, Zarah balances crisp morning bloom with a sensual golden dry-down.',
    ARRAY[
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/products/prod-saffron-edp.jpg',
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-attar.jpg'
    ],
    ARRAY['Pink Pepper', 'Lychee', 'Mandarin'],
    ARRAY['Damask Rose', 'Saffron', 'Jasmine Sambac'],
    ARRAY['Cashmere Wood', 'Vanilla Bean', 'Soft Musk'],
    '8-10 Hours',
    'Moderate',
    true,
    true,
    true
  ),
  (
    'prod-4',
    'azure-marine-noir-men',
    'Azure Marine Noir',
    'AMIN Reserve',
    'Men',
    ARRAY['Men', 'Unisex'],
    'Fresh & Aquatic',
    'Eau de Parfum',
    'BESTSELLER',
    4.7,
    276,
    'Crisp Calabrian bergamot and sea salt collide with aromatic clary sage, smoked cedar, and mineral ambroxan for Indian summers.',
    'Crafted for crisp boardroom mornings and coastal nights — fresh without losing rich woody character.',
    ARRAY[
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/products/prod-blue-aqua.jpg',
      'https://hcruduyireiynsewiikp.supabase.co/storage/v1/object/public/amin-media/banners/hero-men-reserve.jpg'
    ],
    ARRAY['Calabrian Bergamot', 'Sea Spray', 'Grapefruit'],
    ARRAY['Blue Lavender', 'Clary Sage', 'Cardamom'],
    ARRAY['Atlas Cedar', 'Ambroxan', 'Vetiver'],
    '8-10 Hours',
    'Strong',
    true,
    true,
    true
  )
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "Variant" (
  "id", "productId", "mlSize", "pricePaise", "mrpPaise", "stock", "sku", "lowStockThreshold"
)
VALUES
  ('var-1-12', 'prod-1', '12ml', 149900, 179900, 28, 'AMN-SAO-012', 8),
  ('var-1-50', 'prod-1', '50ml', 389900, 449900, 16, 'AMN-SAO-050', 6),
  ('var-1-100', 'prod-1', '100ml', 629900, 720000, 5, 'AMN-SAO-100', 6),
  ('var-2-6', 'prod-2', '6ml', 89900, 109900, 44, 'AMN-RMA-006', 10),
  ('var-2-12', 'prod-2', '12ml', 159900, 189900, 22, 'AMN-RMA-012', 8),
  ('var-2-24', 'prod-2', '24ml', 289900, 339900, 7, 'AMN-RMA-024', 8),
  ('var-3-30', 'prod-3', '30ml', 139900, 165000, 32, 'AMN-ZSR-030', 8),
  ('var-3-50', 'prod-3', '50ml', 219900, 259900, 19, 'AMN-ZSR-050', 8),
  ('var-3-100', 'prod-3', '100ml', 349900, 399900, 11, 'AMN-ZSR-100', 5),
  ('var-4-50', 'prod-4', '50ml', 169900, 199900, 35, 'AMN-AMN-050', 10),
  ('var-4-100', 'prod-4', '100ml', 269900, 319900, 24, 'AMN-AMN-100', 8)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "StockLedger" ("id", "variantId", "change", "balanceAfter", "reason", "refId", "userId", "note")
VALUES
  ('sl-seed-1', 'var-1-12', 28, 28, 'MANUAL_ADJUST', 'SEED-INIT-003', 'usr-admin-1', 'Initial storefront catalog stock'),
  ('sl-seed-2', 'var-1-50', 16, 16, 'MANUAL_ADJUST', 'SEED-INIT-003', 'usr-admin-1', 'Initial storefront catalog stock'),
  ('sl-seed-3', 'var-2-12', 22, 22, 'MANUAL_ADJUST', 'SEED-INIT-003', 'usr-admin-1', 'Initial storefront catalog stock'),
  ('sl-seed-4', 'var-3-50', 19, 19, 'MANUAL_ADJUST', 'SEED-INIT-003', 'usr-admin-1', 'Initial storefront catalog stock'),
  ('sl-seed-5', 'var-4-100', 24, 24, 'MANUAL_ADJUST', 'SEED-INIT-003', 'usr-admin-1', 'Initial storefront catalog stock')
ON CONFLICT ("id") DO NOTHING;

-- 3. ACTIVE PROMO COUPONS
INSERT INTO "Coupon" ("id", "code", "description", "type", "value", "minOrder", "usageCount", "expiryDate", "isActive")
VALUES
  ('cp-1', 'AMIN10', '10% off on orders above Rs 1,499', 'PERCENT', 10, 1499, 0, '2027-12-31T23:59:59Z', true),
  ('cp-2', 'OUD500', 'Flat Rs 500 off on orders above Rs 3,999', 'FLAT', 500, 3999, 0, '2027-12-31T23:59:59Z', true)
ON CONFLICT ("id") DO NOTHING;

