"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { ProductCard } from "@/components/store/ProductCard";
import { GenderCategory, ScentFamily } from "@/lib/types";

const CATEGORIES: GenderCategory[] = [
  "Oud",
  "Attar",
  "Men",
  "Women",
  "Perfumes",
  "Bakhoor",
  "Gift Sets",
  "Items",
  "Accessories",
];

const SCENTS: ScentFamily[] = [
  "Oud & Woody",
  "Floral & Rose",
  "Amber & Spicy",
  "Fresh & Aquatic",
  "Musk & Oriental",
];

const ML_FILTERS = ["6ml", "12ml", "24ml", "30ml", "50ml", "100ml"];

function ProductsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { products, settings, wishlistIds } = useAppState();

  const categoryList = useMemo(() => {
    const custom = Array.isArray(settings.categoryConfig)
      ? settings.categoryConfig
          .filter((c) => c.isVisible !== false)
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((c) => c.slug)
      : [];
    return custom.length > 0 ? custom : CATEGORIES;
  }, [settings.categoryConfig]);

  const urlCat = searchParams.get("category") ?? "";
  const urlScent = searchParams.get("scent") ?? "";
  const urlQuery = searchParams.get("q") ?? "";
  const urlSort = searchParams.get("sort") ?? "featured";
  const urlWishlist = searchParams.get("wishlist") === "1";
  const urlPrice = searchParams.get("price") ?? "all";
  const urlMl = searchParams.get("ml") ?? "";
  const urlInStock = searchParams.get("inStock") === "1";

  const [query, setQuery] = useState(urlQuery);
  const [selectedCategory, setSelectedCategory] = useState(urlCat);
  const [selectedScent, setSelectedScent] = useState(urlScent);
  const [selectedMl, setSelectedMl] = useState(urlMl);
  const [priceBucket, setPriceBucket] = useState(urlPrice);
  const [sortBy, setSortBy] = useState(urlSort);
  const [wishlistOnly, setWishlistOnly] = useState(urlWishlist);
  const [inStockOnly, setInStockOnly] = useState(urlInStock);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileFilterOpen]);
  useEffect(() => {
    setSelectedCategory(urlCat);
    setSelectedScent(urlScent);
    setQuery(urlQuery);
    setSortBy(urlSort);
    setWishlistOnly(urlWishlist);
    setPriceBucket(urlPrice);
    setSelectedMl(urlMl);
    setInStockOnly(urlInStock);
  }, [urlCat, urlScent, urlQuery, urlSort, urlWishlist, urlPrice, urlMl, urlInStock]);

  const updateUrlParams = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([k, v]) => {
      if (!v || v === "all" || v === "featured") {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    });
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isActive) return false;
      if (wishlistOnly && !wishlistIds.includes(p.id)) return false;

      if (selectedCategory) {
        const matchesPrimary =
          p.category.toLowerCase() === selectedCategory.toLowerCase();
        const matchesTag =
          p.tags?.some(
            (t) => t.toLowerCase() === selectedCategory.toLowerCase()
          ) ?? false;
        if (!matchesPrimary && !matchesTag) return false;
      }

      if (selectedScent && p.scentFamily !== selectedScent) return false;

      if (
        selectedMl &&
        !p.variants.some(
          (v) => v.mlSize.toLowerCase() === selectedMl.toLowerCase()
        )
      ) {
        return false;
      }

      if (inStockOnly && !p.variants.some((v) => v.stock > 0)) {
        return false;
      }

      if (priceBucket !== "all") {
        const matchesPrice = p.variants.some((v) => {
          if (priceBucket === "under1500") return v.price < 1500;
          if (priceBucket === "1500to3500")
            return v.price >= 1500 && v.price <= 3500;
          if (priceBucket === "above3500") return v.price > 3500;
          return true;
        });
        if (!matchesPrice) return false;
      }

      if (q) {
        const hay = [
          p.name,
          p.brand,
          p.category,
          ...(p.tags ?? []),
          p.scentFamily,
          p.concentration,
          p.description,
          ...p.topNotes,
          ...p.heartNotes,
          ...p.baseNotes,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const aMin = Math.min(...a.variants.map((v) => v.price));
      const bMin = Math.min(...b.variants.map((v) => v.price));
      if (sortBy === "price-asc") return aMin - bMin;
      if (sortBy === "price-desc") return bMin - aMin;
      if (sortBy === "rating") return b.rating - a.rating;
      if (sortBy === "bestsellers") return b.reviewCount - a.reviewCount;
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
  }, [
    products,
    query,
    selectedCategory,
    selectedScent,
    selectedMl,
    priceBucket,
    sortBy,
    wishlistOnly,
    inStockOnly,
    wishlistIds,
  ]);

  const setCategoryFilter = (cat: string) => {
    const next = selectedCategory === cat ? "" : cat;
    setSelectedCategory(next);
    updateUrlParams({ category: next || null });
    setMobileFilterOpen(false);
  };

  const setScentFilter = (scent: string) => {
    const next = selectedScent === scent ? "" : scent;
    setSelectedScent(next);
    updateUrlParams({ scent: next || null });
    setMobileFilterOpen(false);
  };

  const setMlFilter = (ml: string) => {
    const next = selectedMl === ml ? "" : ml;
    setSelectedMl(next);
    updateUrlParams({ ml: next || null });
    setMobileFilterOpen(false);
  };

  const setPriceFilter = (bucket: string) => {
    setPriceBucket(bucket);
    updateUrlParams({ price: bucket === "all" ? null : bucket });
    setMobileFilterOpen(false);
  };

  const setSortFilter = (sort: string) => {
    setSortBy(sort);
    updateUrlParams({ sort: sort === "featured" ? null : sort });
  };

  const setWishlistFilter = (checked: boolean) => {
    setWishlistOnly(checked);
    updateUrlParams({ wishlist: checked ? "1" : null });
    setMobileFilterOpen(false);
  };

  const setStockFilter = (checked: boolean) => {
    setInStockOnly(checked);
    updateUrlParams({ inStock: checked ? "1" : null });
    setMobileFilterOpen(false);
  };

  const resetFilters = () => {
    setQuery("");
    setSelectedCategory("");
    setSelectedScent("");
    setSelectedMl("");
    setPriceBucket("all");
    setWishlistOnly(false);
    setInStockOnly(false);
    setSortBy("featured");
    router.push(pathname, { scroll: false });
    setMobileFilterOpen(false);
  };

  const activeChips: { label: string; clear: () => void }[] = [];
  if (selectedCategory) {
    activeChips.push({
      label: `Category: ${selectedCategory}`,
      clear: () => setCategoryFilter(selectedCategory),
    });
  }
  if (selectedScent) {
    activeChips.push({
      label: `Scent: ${selectedScent}`,
      clear: () => setScentFilter(selectedScent),
    });
  }
  if (selectedMl) {
    activeChips.push({
      label: `Size: ${selectedMl}`,
      clear: () => setMlFilter(selectedMl),
    });
  }
  if (priceBucket !== "all") {
    const map: Record<string, string> = {
      under1500: "Under ₹1,500",
      "1500to3500": "₹1,500 – ₹3,500",
      above3500: "₹3,500+",
    };
    activeChips.push({
      label: `Price: ${map[priceBucket] ?? priceBucket}`,
      clear: () => setPriceFilter("all"),
    });
  }
  if (wishlistOnly) {
    activeChips.push({
      label: "Wishlist Only",
      clear: () => setWishlistFilter(false),
    });
  }
  if (inStockOnly) {
    activeChips.push({
      label: "In Stock Only",
      clear: () => setStockFilter(false),
    });
  }
  if (query.trim()) {
    activeChips.push({
      label: `Search: "${query.trim()}"`,
      clear: () => {
        setQuery("");
        updateUrlParams({ q: null });
      },
    });
  }

  const FilterPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#654D3E]">
          Category
        </h3>
        <div className="mt-3 space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("");
              updateUrlParams({ category: null });
            }}
            className={`block w-full text-left text-xs py-1 transition-colors ${
              selectedCategory === ""
                ? "font-bold text-[#654D3E]"
                : "text-neutral-600 hover:text-[#654D3E]"
            }`}
          >
            All Fragrances
          </button>
          {categoryList.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`block w-full text-left text-xs py-1 transition-colors ${
                selectedCategory === cat
                  ? "font-bold text-[#654D3E]"
                  : "text-neutral-600 hover:text-[#654D3E]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[#ECE7DC] pt-5">
        <h3 className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#654D3E]">
          Scent Family
        </h3>
        <div className="mt-3 space-y-1.5">
          {SCENTS.map((scent) => (
            <button
              key={scent}
              type="button"
              onClick={() => setScentFilter(scent)}
              className={`block w-full text-left text-xs py-1 transition-colors ${
                selectedScent === scent
                  ? "font-bold text-[#654D3E]"
                  : "text-neutral-600 hover:text-[#654D3E]"
              }`}
            >
              {scent}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[#ECE7DC] pt-5">
        <h3 className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#654D3E]">
          Bottle Size (ML)
        </h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ML_FILTERS.map((ml) => (
            <button
              key={ml}
              type="button"
              onClick={() => setMlFilter(ml)}
              className={`rounded-[2px] border px-2.5 py-1 text-xs font-semibold transition-all ${
                selectedMl === ml
                  ? "border-[#654D3E] bg-[#654D3E] text-[#EFE9E3]"
                  : "border-[#ECE7DC] bg-[#F9F6F0] text-[#654D3E] hover:border-[#654D3E]"
              }`}
            >
              {ml}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[#ECE7DC] pt-5">
        <h3 className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#654D3E]">
          Price (INR)
        </h3>
        <div className="mt-3 space-y-1.5 text-xs">
          {[
            { id: "all", label: "All Prices" },
            { id: "under1500", label: "Under ₹1,500" },
            { id: "1500to3500", label: "₹1,500 – ₹3,500" },
            { id: "above3500", label: "Luxury ₹3,500+" },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setPriceFilter(b.id)}
              className={`block w-full text-left py-1 transition-colors ${
                priceBucket === b.id
                  ? "font-bold text-[#654D3E]"
                  : "text-neutral-600 hover:text-[#654D3E]"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-[#ECE7DC] pt-5 space-y-2.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#654D3E]">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setStockFilter(e.target.checked)}
            className="h-4 w-4 accent-[#654D3E]"
          />
          In Stock Only
        </label>
        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#654D3E]">
          <input
            type="checkbox"
            checked={wishlistOnly}
            onChange={(e) => setWishlistFilter(e.target.checked)}
            className="h-4 w-4 accent-[#654D3E]"
          />
          Saved Wishlist Only
        </label>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="btn-ajmal-outline w-full py-2.5"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="bg-white">
      {/* Editorial Page Header */}
      <div className="border-b border-[#ECE7DC] bg-[#F9F6F0] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#654D3E]">
            AMIN Fragrance Atelier
          </p>
          <h1 className="mt-1.5 font-serif text-3xl sm:text-5xl font-semibold text-[#654D3E]">
            {wishlistOnly
              ? "Your Saved Wishlist"
              : selectedCategory
              ? `${selectedCategory} Collection`
              : selectedScent
              ? `${selectedScent} Scents`
              : "All Perfumes, Attars & Oud"}
          </h1>
          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-neutral-600">
            Select bottle volume (ML) directly on any creation to preview live pricing
            and real-time boutique stock.
          </p>

          {/* Smooth Horizontal Quick-Category Strip (Mobile + Desktop) */}
          <div className="no-scrollbar mt-6 flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("");
                updateUrlParams({ category: null });
              }}
              className={`shrink-0 rounded-[2px] border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-all ${
                selectedCategory === ""
                  ? "border-[#654D3E] bg-[#654D3E] text-[#EFE9E3]"
                  : "border-[#ECE7DC] bg-white text-[#654D3E] hover:border-[#654D3E]"
              }`}
            >
              All
            </button>
            {categoryList.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 rounded-[2px] border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] transition-all ${
                  selectedCategory === cat
                    ? "border-[#654D3E] bg-[#654D3E] text-[#EFE9E3]"
                    : "border-[#ECE7DC] bg-white text-[#654D3E] hover:border-[#654D3E]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Toolbar */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-neutral-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                const v = e.target.value;
                setQuery(v);
                updateUrlParams({ q: v.trim() || null });
              }}
              placeholder="Search name, notes (e.g., saffron, oud, rose)..."
              className="w-full rounded-[2px] border border-[#ECE7DC] bg-[#F9F6F0] py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-[#654D3E] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(true)}
              className="btn-ajmal-outline px-4 py-2.5 lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#654D3E]" />
              Filters
            </button>

            <span className="text-xs font-medium text-neutral-500">
              {filteredProducts.length} creations
            </span>

            <select
              value={sortBy}
              onChange={(e) => setSortFilter(e.target.value)}
              className="rounded-[2px] border border-[#ECE7DC] bg-white px-3 py-2.5 text-xs font-semibold text-[#654D3E] outline-none focus:border-[#654D3E]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="bestsellers">Sort: Bestsellers</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#654D3E]/60 bg-[#F9F6F0] px-3 py-1 text-[11px] font-semibold text-[#654D3E] hover:bg-[#654D3E] hover:text-white transition-colors"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] font-semibold uppercase tracking-wider text-[#654D3E] underline ml-1"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Main Content Grid */}
        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">{FilterPanel}</aside>

          <div>
            {filteredProducts.length === 0 ? (
              <div className="border border-[#ECE7DC] bg-[#F9F6F0] py-16 text-center">
                <p className="font-serif text-2xl font-semibold">
                  No matching fragrances found
                </p>
                <p className="mt-1 text-sm text-neutral-500">
                  Try clearing some filters or searching a different scent note.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-ajmal-dark mt-5 px-7 py-3"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
                {filteredProducts.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Smooth Mobile Filter Drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="animate-slide-left w-[82vw] max-w-sm overflow-y-auto overscroll-contain bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between border-b border-[#ECE7DC] pb-3">
              <h2 className="font-serif text-xl font-semibold">Refine Scents</h2>
              <button
                type="button"
                onClick={() => setMobileFilterOpen(false)}
                className="p-1 hover:text-[#654D3E]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
          <div
            className="flex-1 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileFilterOpen(false)}
          />
        </div>
      )}
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-neutral-500">
          Loading AMIN Fragrance Catalog...
        </div>
      }
    >
      <ProductsContent />
    </Suspense>
  );
}
