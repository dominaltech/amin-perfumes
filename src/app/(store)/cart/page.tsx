"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, Truck } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { computeCouponEligibility } from "@/lib/coupon";
import { computeUniversalDelivery } from "@/lib/delivery";
import { formatINR } from "@/lib/format";

export default function CartPage() {
  const router = useRouter();
  const {
    products,
    settings,
    cart,
    cartSubtotal,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    applyCouponCode,
    clearCoupon,
    discoveryRewardAmount,
    activeCustomer,
  } = useAppState();

  const [couponCode, setCouponCode] = useState("");
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  const delivery = computeUniversalDelivery(cartSubtotal, settings);

  const discount = computeCouponEligibility(
    appliedCoupon,
    cart,
    products
  ).discountAmount;
  const total = Math.max(
    0,
    cartSubtotal - discount - discoveryRewardAmount + delivery.charge
  );

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    const res = await applyCouponCode(couponCode);
    setCouponFeedback(res.message);
  };

  return (
    <div className="bg-white">
      <div className="border-b border-[#E8E2D7] bg-[#FAF8F4] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
            AMIN Fragrance Cart
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold">
            Your Shopping Cart
          </h1>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {cart.length === 0 ? (
          <div className="border border-[#E8E2D7] bg-[#FAF8F4] py-16 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-[#B88933]" />
            <h2 className="mt-4 font-serif text-2xl font-semibold">
              Your fragrance cart is empty
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Add your favourite Oud, Attar, or Eau de Parfum to continue.
            </p>
            <Link
              href="/products"
              className="mt-6 inline-block bg-[#141414] px-8 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white hover:bg-[#B88933]"
            >
              Browse Perfumes
            </Link>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
            <div className="divide-y divide-[#E8E2D7] border-t border-b border-[#E8E2D7]">
              {cart.map((item) => (
                <div key={item.variantId} className="flex gap-5 py-6">
                  <Link
                    href={`/products/${item.slug}`}
                    className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden border border-[#E8E2D7] bg-[#F7F4EE]"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ShoppingBag className="h-6 w-6 text-[#8C705F]/60" />
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B88933]">
                          {item.brand}
                        </p>
                        <Link
                          href={`/products/${item.slug}`}
                          className="font-serif text-xl font-semibold hover:text-[#B88933]"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-1 text-xs text-neutral-500">
                          Volume: <strong>{item.mlSize}</strong> • SKU {item.sku}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        className="text-neutral-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E8E2D7]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.variantId, item.qty - 1)}
                          className="px-3 py-1.5 hover:bg-[#FAF8F4]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-4 text-xs font-semibold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.variantId, item.qty + 1)}
                          className="px-3 py-1.5 hover:bg-[#FAF8F4]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold">{formatINR(item.price * item.qty)}</p>
                        <p className="text-[11px] text-neutral-400">
                          {formatINR(item.price)} each
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="h-fit border border-[#E8E2D7] bg-[#FAF8F4] p-6">
              <h2 className="font-serif text-2xl font-semibold">Order Summary</h2>

              <form onSubmit={handleCoupon} className="mt-5 flex gap-2">
                <div className="relative flex-1">
                  <Tag className="absolute left-3 top-3 h-3.5 w-3.5 text-[#B88933]" />
                  <input
                    type="text"
                    readOnly={Boolean(appliedCoupon)}
                    value={appliedCoupon ? appliedCoupon.code : couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="Enter coupon for discount"
                    className={`w-full border border-[#E8E2D7] py-2.5 pl-9 pr-3 text-xs uppercase outline-none placeholder:normal-case ${
                      appliedCoupon
                        ? "bg-[#FAF8F4] font-semibold text-[#654D3E]"
                        : "bg-white focus:border-[#B88933]"
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={Boolean(appliedCoupon) || !couponCode.trim()}
                  className="btn-ajmal-dark px-5 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {appliedCoupon ? "Applied" : "Apply"}
                </button>
              </form>
              {couponFeedback && (
                <p className="mt-2 text-xs text-[#B88933]">{couponFeedback}</p>
              )}
              {appliedCoupon && (
                <div className="mt-2 flex items-center justify-between bg-[#E6D6B8]/40 px-3 py-1.5 text-xs">
                  <span>
                    <strong>{appliedCoupon.code}</strong> (-{formatINR(discount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearCoupon();
                      setCouponCode("");
                      setCouponFeedback(null);
                    }}
                    className="underline text-neutral-600"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="mt-6 space-y-2.5 border-t border-[#E8E2D7] pt-4 text-sm">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#141414]">{formatINR(cartSubtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo Discount</span>
                    <span>-{formatINR(discount)}</span>
                  </div>
                )}
                {discoveryRewardAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discovery Set Reward</span>
                    <span>-{formatINR(discoveryRewardAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-600">
                  <span>Delivery Across India</span>
                  {delivery.isFree ? (
                    <span className="font-semibold text-emerald-700">FREE</span>
                  ) : (
                    <span className="font-semibold text-[#141414]">
                      {formatINR(delivery.charge)}
                    </span>
                  )}
                </div>
                <div className="flex justify-between border-t border-[#E8E2D7] pt-3 text-base font-bold">
                  <span>Total (INR)</span>
                  <span>{formatINR(total)}</span>
                </div>
              </div>

              {discoveryRewardAmount > 0 && (
                <div className="mt-4 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
                  One-time <strong>{formatINR(discoveryRewardAmount)}</strong> discount applied from your previous Discovery Set purchase.
                </div>
              )}

              <div className="mt-4 flex items-center justify-center gap-1.5 rounded border border-[#D9C7B2] bg-white px-3 py-2 text-[11px] font-semibold text-[#654D3E]">
                <Truck className="h-3.5 w-3.5 text-[#B88933]" />
                {delivery.isFree ? (
                  <span className="text-emerald-700">
                    Free Delivery Across India
                  </span>
                ) : (
                  <span>
                    Add {formatINR(delivery.remainingForFree)} more for Free Delivery
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!activeCustomer) {
                    router.push("/login?mode=register&next=/checkout");
                    return;
                  }
                  router.push("/checkout");
                }}
                className="btn-ajmal-dark mt-6 w-full py-4"
              >
                Confirm Order <ArrowRight className="h-4 w-4" />
              </button>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
                <ShieldCheck className="h-4 w-4 text-[#B88933]" />
                Stock reserved on order confirmation • 100% Secure Payment
              </p>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
