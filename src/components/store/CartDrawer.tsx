"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { formatINR } from "@/lib/format";

export function CartDrawer() {
  const router = useRouter();
  const {
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeFromCart,
    settings,
    appliedCoupon,
    applyCouponCode,
    clearCoupon,
    activeCustomer,
    setAccountPromptOpen,
  } = useAppState();

  const [couponInput, setCouponInput] = useState("");
  const [couponMsg, setCouponMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!cartDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [cartDrawerOpen]);

  if (!cartDrawerOpen) return null;

  const hasFreeThreshold = settings.freeDeliveryAbove > 0;
  const remainingForFree = hasFreeThreshold
    ? Math.max(0, settings.freeDeliveryAbove - cartSubtotal)
    : 0;
  const progressPct = hasFreeThreshold
    ? Math.min(100, Math.round((cartSubtotal / settings.freeDeliveryAbove) * 100))
    : 100;
  const discountAmount = appliedCoupon
    ? appliedCoupon.type === "PERCENT"
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : appliedCoupon.value
    : 0;
  const delivery =
    cartSubtotal === 0 ||
    (hasFreeThreshold &&
      cartSubtotal - discountAmount >= settings.freeDeliveryAbove)
      ? 0
      : settings.deliveryCharge;
  const grandTotal = Math.max(0, cartSubtotal - discountAmount + delivery);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyCouponCode(couponInput);
    setCouponMsg(res.message);
  };

  return (
    <div className="fixed inset-0 z-[70] flex h-[100dvh] justify-end">
      <div
        className="flex-1 bg-black/55 backdrop-blur-xs"
        onClick={() => setCartDrawerOpen(false)}
      />
      <aside className="animate-slide-right relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5DFD3] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#654D3E]" />
            <h2 className="font-serif text-xl font-semibold tracking-wide">
              Shopping Cart ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="p-1.5 hover:text-[#654D3E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="bg-[#F9F6F0] px-6 py-3 border-b border-[#E5DFD3]">
          <div className="flex items-center gap-2 text-xs font-medium text-[#654D3E]">
            <Truck className="h-4 w-4 text-[#654D3E]" />
            {!hasFreeThreshold ? (
              <span>
                {settings.deliveryCharge <= 0 ? (
                  <strong className="text-[#654D3E]">
                    Complimentary Delivery on all orders
                  </strong>
                ) : (
                  <>
                    Standard Delivery:{" "}
                    <strong className="text-[#654D3E]">
                      {formatINR(settings.deliveryCharge)}
                    </strong>{" "}
                    on all orders
                  </>
                )}
              </span>
            ) : remainingForFree === 0 ? (
              <span>
                <strong className="text-[#654D3E]">Complimentary Express Delivery</strong> unlocked
              </span>
            ) : (
              <span>
                Add <strong>{formatINR(remainingForFree)}</strong> more for Free Delivery
              </span>
            )}
          </div>
          {hasFreeThreshold && (
            <div className="mt-2 h-1 w-full overflow-hidden bg-[#E5DFD3]">
              <div
                className="h-full bg-[#654D3E] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-[#654D3E]" />
              <p className="mt-4 font-serif text-2xl font-semibold">
                Your cart is empty
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Explore pure Dahn Al Oudh, concentrated attars, and signature EDPs.
              </p>
              <Link
                href="/products"
                onClick={() => setCartDrawerOpen(false)}
                className="btn-ajmal-dark mt-6 px-7 py-3.5"
              >
                Explore Fragrances
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-4 border-b border-[#F4EFE4] pb-4"
                >
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={() => setCartDrawerOpen(false)}
                    className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden border border-[#E5DFD3] bg-[#F9F6F0]"
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ShoppingBag className="h-5 w-5 text-[#8C705F]/60" />
                    )}
                  </Link>
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#654D3E]">
                          {item.brand}
                        </p>
                        <Link
                          href={`/products/${item.slug}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="font-serif text-base font-semibold leading-snug text-[#654D3E] hover:text-[#654D3E]"
                        >
                          {item.productName}
                        </Link>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          Size: <strong className="text-[#654D3E]">{item.mlSize}</strong> • SKU {item.sku}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        className="text-neutral-400 hover:text-red-600 p-1"
                        title="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E5DFD3]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.variantId, item.qty - 1)}
                          className="px-2.5 py-1 text-neutral-600 hover:bg-[#F9F6F0]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-3 text-xs font-semibold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.variantId, item.qty + 1)}
                          className="px-2.5 py-1 text-neutral-600 hover:bg-[#F9F6F0]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="text-sm font-bold text-[#654D3E]">
                        {formatINR(item.price * item.qty)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-[#E5DFD3] bg-[#F9F6F0] px-6 py-5">
            <form onSubmit={handleApplyCoupon} className="mb-3 flex gap-2">
              <div className="relative flex-1">
                <Tag className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#654D3E]" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (try AMIN10)"
                  className="w-full border border-[#E5DFD3] bg-white py-2 pl-8 pr-3 text-xs uppercase tracking-wider outline-none focus:border-[#654D3E]"
                />
              </div>
              <button type="submit" className="btn-ajmal-outline bg-white px-4 py-2">
                Apply
              </button>
            </form>
            {couponMsg && (
              <p className="mb-2 text-[11px] text-[#654D3E] font-semibold">{couponMsg}</p>
            )}
            {appliedCoupon && (
              <div className="mb-2 flex items-center justify-between bg-[#EFE9E3]/45 px-3 py-1.5 text-xs">
                <span>
                  Coupon <strong>{appliedCoupon.code}</strong> (-{formatINR(discountAmount)})
                </span>
                <button
                  type="button"
                  onClick={clearCoupon}
                  className="text-[11px] underline text-neutral-600"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-[#654D3E]">{formatINR(cartSubtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-semibold text-[#654D3E]">
                  {delivery === 0 ? "FREE" : formatINR(delivery)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E5DFD3] pt-2 text-sm font-bold text-[#654D3E]">
                <span>Estimated Total</span>
                <span>{formatINR(grandTotal)}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link
                href="/cart"
                onClick={() => setCartDrawerOpen(false)}
                className="btn-ajmal-outline bg-white py-3"
              >
                View Cart
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  if (!activeCustomer) {
                    setAccountPromptOpen(true);
                    return;
                  }
                  router.push("/checkout");
                }}
                className="btn-ajmal-dark py-3"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
