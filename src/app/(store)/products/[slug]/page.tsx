"use client";

import React, { use, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Truck,
  Wind,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { doesCouponMatchProduct } from "@/lib/coupon";
import { computeUniversalDelivery } from "@/lib/delivery";
import { formatINR } from "@/lib/format";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductReviewsSection } from "@/components/store/ProductReviewsSection";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const {
    loading,
    products,
    coupons,
    settings,
    addToCart,
    activeCustomer,
    setAccountPromptOpen,
    wishlistIds,
    toggleWishlist,
    discoveryRewardEligible,
    showToast,
  } = useAppState();

  const product = products.find((p) => p.slug === slug) ?? null;
  const galleryImages = product?.images?.filter(Boolean) ?? [];

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(
    (product?.variants.find((v) => v.stock > 0) ?? product?.variants[0])?.id ??
      ""
  );
  const [qty, setQty] = useState(1);
  const [pincode, setPincode] = useState("");
  const [pincodeStatus, setPincodeStatus] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  if (!product) {
    if (loading || products.length === 0) {
      return (
        <div className="mx-auto max-w-7xl px-4 py-16 text-center text-xs uppercase tracking-widest text-[#8C705F]">
          Loading fragrance details...
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold text-[#654D3E]">
          Fragrance Not Found
        </h1>
        <p className="mt-2 text-xs text-neutral-500">
          This perfume may have been moved or is no longer active.
        </p>
        <Link
          href="/products"
          className="btn-ajmal-dark mt-6 inline-flex px-7 py-3"
        >
          Browse All Fragrances
        </Link>
      </div>
    );
  }

  const safeImageIdx =
    galleryImages.length > 0 ? activeImageIdx % galleryImages.length : 0;

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants.find((v) => v.stock > 0) ??
    product.variants[0];
  const isWishlisted = wishlistIds.includes(product.id);
  const related = products
    .filter((p) => p.id !== product.id && p.isActive)
    .slice(0, 4);

  const outOfStock = selectedVariant.stock <= 0;
  const lowStock =
    selectedVariant.stock > 0 &&
    selectedVariant.stock <= selectedVariant.lowStockThreshold;

  const goPrev = () => {
    setActiveImageIdx(
      (i) => (i - 1 + galleryImages.length) % galleryImages.length
    );
  };

  const goNext = () => {
    setActiveImageIdx((i) => (i + 1) % galleryImages.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || galleryImages.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 36) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  const prodDelivery = computeUniversalDelivery(selectedVariant.price, settings);
  const deliveryBadgeLabel = prodDelivery.isAlwaysFree
    ? "Free Delivery Across India"
    : prodDelivery.isFree
    ? "Free Delivery Across India"
    : prodDelivery.threshold > 0
    ? `Free Delivery on orders ${formatINR(prodDelivery.threshold)}+ (${formatINR(prodDelivery.baseCharge)} below)`
    : `Standard Delivery ${formatINR(prodDelivery.baseCharge)} Across India`;

  const checkPincode = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(pincode.trim())) {
      setPincodeStatus(
        `${deliveryBadgeLabel} to ${pincode} — Estimated 2–3 business days.`
      );
    } else {
      setPincodeStatus("Please enter a valid 6-digit Indian pincode.");
    }
  };

  return (
    <div className="bg-white">
      {/* Breadcrumb */}
      <div className="border-b border-[#E6DDD5] bg-[#F8F5F2]">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 text-xs text-neutral-500 sm:px-6 lg:px-8">
          <Link href="/" className="hover:text-[#654D3E]">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link
            href={`/products?category=${encodeURIComponent(product.category)}`}
            className="hover:text-[#654D3E]"
          >
            {product.category}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-medium text-[#654D3E] truncate">
            {product.name}
          </span>
        </div>
      </div>

      {/* Main Product Section */}
      <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          {/* Swipeable & Arrow-Slidable Image Gallery */}
          <div className="space-y-4">
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="relative aspect-square overflow-hidden border border-[#E6DDD5] bg-[#F8F5F2] select-none"
            >
              <div
                className="flex h-full w-full transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${safeImageIdx * 100}%)` }}
              >
                {galleryImages.length > 0 ? (
                  galleryImages.map((img, i) => (
                    <div key={`${img}-${i}`} className="h-full w-full shrink-0">
                      <img
                        src={img}
                        alt={`${product.name} view ${i + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  ))
                ) : (
                  <div className="flex h-full w-full shrink-0 flex-col items-center justify-center gap-2 bg-[#F8F5F2] text-[#8C705F]/60">
                    <Sparkles className="h-12 w-12 stroke-[1.3]" />
                    <span className="text-xs font-medium uppercase tracking-[0.2em]">
                      {product.brand || "AMiN Perfumes"}
                    </span>
                  </div>
                )}
              </div>

              {product.badge && (
                <span className="absolute left-3.5 top-3.5 bg-[#654D3E] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#EFE9E3]">
                  {product.badge}
                </span>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous image"
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#654D3E] shadow-md hover:bg-white transition-colors"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next image"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#654D3E] shadow-md hover:bg-white transition-colors"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>

                  <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-xs">
                    {galleryImages.map((_, i) => (
                      <button
                        key={i}
                        type="button"
                        aria-label={`View image ${i + 1}`}
                        onClick={() => setActiveImageIdx(i)}
                        className={`h-1.5 rounded-full transition-all ${
                          i === activeImageIdx
                            ? "w-5 bg-white"
                            : "w-1.5 bg-white/50"
                        }`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {galleryImages.map((img, i) => (
                  <button
                    key={`${img}-thumb-${i}`}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`h-20 w-20 shrink-0 overflow-hidden border-2 bg-[#F8F5F2] transition-all ${
                      i === activeImageIdx
                        ? "border-[#654D3E]"
                        : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} thumbnail ${i + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#654D3E]">
                {!/\bamin\b/i.test(product.brand || "") && product.brand
                  ? `${product.brand} • ${product.concentration}`
                  : product.concentration}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                <Star className="h-4 w-4 fill-[#8C705F] text-[#8C705F]" />
                {product.rating.toFixed(1)} ({product.reviewCount} reviews)
              </span>
            </div>

            <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-[#654D3E]">
              {product.name}
            </h1>

            <p className="mt-4 text-sm sm:text-base leading-relaxed text-neutral-600">
              {String(product.description ?? "")
                .replace(/\bartisanal\s+amin\s+perfumes\s+fine\s+fragrance/gi, "Fine fragrance")
                .replace(/\bamin\s+perfumes\b/gi, "")
                .replace(/\bamin\s+signature\b/gi, "")
                .replace(/\s{2,}/g, " ")
                .trim()}
            </p>

            {/* Live Price & Stock Status */}
            <div className="mt-6 border-y border-[#E6DDD5] py-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-bold text-[#654D3E]">
                  {formatINR(selectedVariant.price)}
                </span>
                {selectedVariant.mrp &&
                  selectedVariant.mrp > selectedVariant.price && (
                    <span className="text-base text-neutral-400 line-through">
                      {formatINR(selectedVariant.mrp)}
                    </span>
                  )}
                <span className="text-xs text-neutral-500">
                  (Inclusive of all taxes)
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-mono text-neutral-500">
                  SKU: {selectedVariant.sku}
                </span>
                <span>•</span>
                {outOfStock ? (
                  <span className="font-semibold text-red-600">
                    Out of Stock
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> In Stock
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#D9C7B2] bg-[#FAF6F0] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#654D3E]">
                  <Truck className="h-3.5 w-3.5 text-[#B88933]" />
                  {deliveryBadgeLabel}
                </span>
                {discoveryRewardEligible &&
                  !product.isDiscoverySet &&
                  String(product.category ?? "").trim().toLowerCase() ===
                    "perfumes" && (
                    <span className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                      {settings.discoveryRewardType === "PERCENT"
                        ? `${settings.discoveryRewardValue ?? 499}%`
                        : formatINR(Number(settings.discoveryRewardValue ?? 499))}{" "}
                      Discovery Set Perfume Credit Unlocked (Valid 30 days)
                    </span>
                  )}
              </div>

              {(() => {
                const eligibleCoupons = coupons.filter(
                  (cp) =>
                    cp.isActive &&
                    new Date(cp.expiryDate).getTime() >= Date.now() &&
                    doesCouponMatchProduct(cp, product)
                );
                if (eligibleCoupons.length === 0) return null;
                return (
                  <div className="mt-3 space-y-2">
                    <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#8C705F]">
                      <Tag className="h-3.5 w-3.5 text-[#B88933]" /> Available Offers
                    </p>
                    <div className="space-y-1.5">
                      {eligibleCoupons.map((cp) => {
                        const isCopied = copiedCode === cp.code;
                        const benefit =
                          cp.type === "PERCENT"
                            ? `${cp.value}% OFF`
                            : `FLAT ${formatINR(cp.value)} OFF`;
                        const minText =
                          Number(cp.minOrder ?? 0) > 0
                            ? `Min order ${formatINR(cp.minOrder)}`
                            : "No min order";
                        return (
                          <div
                            key={cp.id}
                            className="flex items-center justify-between gap-3 rounded border border-dashed border-[#C5A059] bg-[#FAF6F0] px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono font-bold text-[#141414]">
                                  {cp.code}
                                </span>
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                                  {benefit}
                                </span>
                                <span className="text-[11px] text-neutral-500">
                                  • {minText}
                                </span>
                              </div>
                              {cp.description && (
                                <p className="mt-0.5 truncate text-[11px] text-neutral-600">
                                  {cp.description}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (typeof navigator !== "undefined" && navigator.clipboard) {
                                  void navigator.clipboard.writeText(cp.code);
                                }
                                setCopiedCode(cp.code);
                                showToast(`Copied coupon ${cp.code}`);
                                window.setTimeout(() => {
                                  setCopiedCode((prev) =>
                                    prev === cp.code ? null : prev
                                  );
                                }, 2000);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded border border-[#141414] bg-white px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#141414] hover:bg-[#141414] hover:text-white transition-colors"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy
                                </>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* ML Variant Display / Selector */}
            {Boolean(product.isSingleVariant) || product.variants.length <= 1 ? (
              <div className="mt-6 flex items-center justify-between rounded-[3px] border border-[#E6DDD5] bg-[#F8F5F2] px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#654D3E]">
                  Pack Size / Volume
                </span>
                <span className="text-sm font-bold text-[#654D3E]">
                  {selectedVariant.mlSize}
                </span>
              </div>
            ) : (
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.16em] text-[#654D3E]">
                    Select Bottle Volume (ML)
                  </span>
                  <span className="text-xs text-[#654D3E] font-medium">
                    Selected: {selectedVariant.mlSize}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {product.variants.map((variant) => {
                    const active = variant.id === selectedVariant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setQty(1);
                        }}
                        className={`rounded-[3px] border p-3 text-left transition-all ${
                          active
                            ? "border-[#654D3E] bg-[#654D3E] text-white"
                            : "border-[#E6DDD5] bg-[#F8F5F2] text-[#654D3E] hover:border-[#654D3E]"
                        }`}
                      >
                        <p className="text-sm font-bold">{variant.mlSize}</p>
                        <p
                          className={`text-xs ${
                            active ? "text-[#EFE9E3]" : "text-neutral-600"
                          }`}
                        >
                          {formatINR(variant.price)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity & Buy Now (Highlighted) / Add to Cart */}
            <div className="mt-6 flex flex-wrap gap-3">
              <div className="inline-flex items-center border border-[#E6DDD5]">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3.5 py-3 hover:bg-[#F8F5F2]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-sm font-semibold">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQty((q) => Math.min(selectedVariant.stock || 1, q + 1))
                  }
                  className="px-3.5 py-3 hover:bg-[#F8F5F2]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addToCart(product, selectedVariant.id, qty, false);
                  if (!activeCustomer) {
                    setAccountPromptOpen(true);
                    return;
                  }
                  router.push("/checkout");
                }}
                className="btn-ajmal-dark flex-1 px-6 py-4 disabled:bg-neutral-300 disabled:border-neutral-300"
              >
                {outOfStock ? "Out of Stock" : "Buy Now"}
              </button>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addToCart(product, selectedVariant.id, qty, false);
                  router.push("/cart");
                }}
                className="btn-ajmal-outline px-6 py-4 disabled:opacity-40"
              >
                <ShoppingBag className="h-4 w-4" />
                Add to Cart
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Save to wishlist"
                className="border border-[#E6DDD5] px-3.5 py-3.5 hover:border-[#654D3E]"
              >
                <Heart
                  className={`h-5 w-5 ${
                    isWishlisted ? "fill-[#8C705F] text-[#8C705F]" : ""
                  }`}
                />
              </button>
            </div>

            {/* Fragrance Notes & Performance (Top Notes, Longevity, Sillage) */}
            <div className="mt-8 border border-[#E6DDD5] bg-[#F8F5F2] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#654D3E]">
                <Sparkles className="h-4 w-4" /> Fragrance Notes &amp; Performance
              </div>
              <div className="mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                  Notes
                </p>
                <p className="mt-1 text-xs font-medium text-[#654D3E]">
                  {product.topNotes.length > 0
                    ? product.topNotes.join(", ")
                    : "Signature House Blend"}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4 border-t border-[#E6DDD5] pt-4 text-xs">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#8C705F]" />
                  <span>
                    Longevity: <strong>{product.longevity}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Wind className="h-4 w-4 text-[#8C705F]" />
                  <span>
                    Sillage: <strong>{product.sillage}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Pincode Checker */}
            <form
              onSubmit={checkPincode}
              className="mt-6 border border-[#E6DDD5] p-4"
            >
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                <Truck className="h-4 w-4 text-[#8C705F]" /> Check Delivery
                Timeline
              </div>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="Enter 6-digit pincode (e.g. 400001)"
                  className="flex-1 border border-[#E6DDD5] px-3 py-2 text-xs outline-none focus:border-[#654D3E]"
                />
                <button
                  type="submit"
                  className="btn-ajmal-dark px-4 py-2"
                >
                  Check
                </button>
              </div>
              {pincodeStatus && (
                <p className="mt-2 text-xs text-emerald-700 font-medium">
                  {pincodeStatus}
                </p>
              )}
            </form>

            {/* Craft Story */}
            <div className="mt-6 space-y-2 border-t border-[#E6DDD5] pt-5 text-xs leading-relaxed text-neutral-600">
              <p className="font-semibold uppercase tracking-wider text-[#654D3E]">
                Atelier Note
              </p>
              <p>{product.story}</p>
              <p className="flex items-center gap-1.5 pt-2 text-[#654D3E] font-medium">
                <ShieldCheck className="h-4 w-4" />
                <Link href="/refund-return-policy" className="hover:underline">
                  Return Policy
                </Link>{" "}
                • Sealed &amp; dispatched directly
              </p>
            </div>
          </div>
        </div>

        {/* Verified Customer Reviews */}
        <ProductReviewsSection
          productId={product.id}
          productName={product.name}
          initialRating={product.rating}
          initialCount={product.reviewCount}
        />

        {/* Related Fragrances */}
        <section className="mt-16 border-t border-[#E6DDD5] pt-12">
          <h2 className="font-serif text-3xl font-semibold text-[#654D3E]">
            You May Also Like
          </h2>
          <div className="mt-7 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
