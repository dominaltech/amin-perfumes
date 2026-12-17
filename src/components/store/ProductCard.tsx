"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Heart, Sparkles, Star } from "lucide-react";
import { Product } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { useAppState } from "@/components/providers/AppStateProvider";

export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const { addToCart, wishlistIds, toggleWishlist } = useAppState();
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id ?? ""
  );
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];
  const isWishlisted = wishlistIds.includes(product.id);

  if (!selectedVariant) return null;

  const outOfStock = selectedVariant.stock <= 0;
  const discountPct =
    selectedVariant.mrp && selectedVariant.mrp > selectedVariant.price
      ? Math.round(
          ((selectedVariant.mrp - selectedVariant.price) / selectedVariant.mrp) *
            100
        )
      : 0;

  const handleAdd = () => {
    addToCart(product, selectedVariant.id, 1, false);
    setJustAdded(true);
    router.push("/cart");
  };

  return (
    <div className="group flex flex-col bg-white">
      {/* Clean Borderless Studio Image Tile */}
      <div className="relative aspect-square overflow-hidden bg-[#F8F5F2]">
        <Link href={`/products/${product.slug}`} className="block h-full w-full">
          {product.images[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#F8F5F2] text-[#8C705F]/60">
              <Sparkles className="h-7 w-7 stroke-[1.4]" />
              <span className="text-[10px] font-medium uppercase tracking-[0.18em]">
                {product.brand || "AMIN"}
              </span>
            </div>
          )}
        </Link>

        {product.badge && (
          <span className="absolute left-2.5 top-2.5 bg-white/95 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-[#654D3E]">
            {product.badge}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label="Toggle wishlist"
          className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#654D3E] transition-colors hover:text-[#8C705F]"
        >
          <Heart
            className={`h-3.5 w-3.5 ${
              isWishlisted ? "fill-[#8C705F] text-[#8C705F]" : ""
            }`}
          />
        </button>

        {outOfStock && (
          <span className="absolute bottom-2.5 left-2.5 bg-neutral-900/90 px-2 py-0.5 text-[9.5px] font-semibold uppercase text-white">
            Sold Out
          </span>
        )}
      </div>

      {/* Clean Editorial Product Info */}
      <div className="flex flex-1 flex-col pt-3">
        <div className="flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-medium uppercase tracking-wider text-neutral-500">
            {product.category}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-neutral-700">
            <Star className="h-3 w-3 fill-[#8C705F] text-[#8C705F]" />
            {product.rating.toFixed(1)}
          </span>
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1 line-clamp-1 font-serif text-base sm:text-lg font-medium text-[#654D3E] hover:text-[#654D3E] transition-colors"
        >
          {product.name}
        </Link>

        <p className="mt-0.5 line-clamp-1 text-[11px] text-neutral-500">
          {product.topNotes.slice(0, 2).join(" • ")}
        </p>

        {/* Clean ML Swatches */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {product.variants.map((variant) => {
            const active = variant.id === selectedVariant.id;
            return (
              <button
                key={variant.id}
                type="button"
                onClick={() => setSelectedVariantId(variant.id)}
                className={`rounded-xs border px-2 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-[#654D3E] bg-[#654D3E] text-white"
                    : "border-neutral-300 bg-white text-neutral-700 hover:border-[#654D3E]"
                }`}
              >
                {variant.mlSize}
              </button>
            );
          })}
        </div>

        {/* Price + Discount + Human-styled Add to Cart */}
        <div className="mt-auto pt-3">
          {discountPct > 0 && (
            <p className="text-[11px] font-semibold text-[#1E7E34]">
              {discountPct}% off
            </p>
          )}
          <div className="mb-2.5 flex items-baseline gap-2">
            <span className="text-sm sm:text-[15px] font-bold text-[#654D3E]">
              {formatINR(selectedVariant.price)}
            </span>
            {selectedVariant.mrp && selectedVariant.mrp > selectedVariant.price && (
              <span className="text-xs text-neutral-400 line-through">
                {formatINR(selectedVariant.mrp)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAdd}
            className={`btn-ajmal-dark w-full py-2.5 text-[11px] ${
              justAdded ? "!bg-[#1E7E34] !border-[#1E7E34]" : ""
            } disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-neutral-200 disabled:text-neutral-500`}
          >
            {justAdded ? (
              <>
                <Check className="h-3.5 w-3.5" /> Added to Cart
              </>
            ) : outOfStock ? (
              "Out of Stock"
            ) : (
              "Add to Cart"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
