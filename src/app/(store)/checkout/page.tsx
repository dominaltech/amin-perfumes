"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { formatINR } from "@/lib/format";
import { Address } from "@/lib/types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    cartSubtotal,
    appliedCoupon,
    settings,
    activeCustomer,
    createRazorpayOrder,
    verifyRazorpayPayment,
    showToast,
  } = useAppState();

  const [name, setName] = useState(activeCustomer?.name ?? "");
  const [phone, setPhone] = useState(activeCustomer?.phone ?? "");
  const [dob, setDob] = useState("");

  const existingAddresses = activeCustomer?.addresses ?? [];
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    existingAddresses.find((a) => a.isDefault)?.id ??
      existingAddresses[0]?.id ??
      "new"
  );

  const [line1, setLine1] = useState("");
  const [line2, setLine2] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("Maharashtra");
  const [pincode, setPincode] = useState("");

  const [submitting, setSubmitting] = useState(false);

  const discount = appliedCoupon
    ? appliedCoupon.type === "PERCENT"
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : appliedCoupon.value
    : 0;
  const delivery =
    cartSubtotal === 0 || cartSubtotal - discount >= settings.freeDeliveryAbove
      ? 0
      : settings.deliveryCharge;
  const total = Math.max(0, cartSubtotal - discount + delivery);

  const handleOpenRazorpay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.replace(/\D/g, "").length < 10) {
      showToast("Please enter customer name and 10-digit mobile number.");
      return;
    }
    if (!activeCustomer && !dob) {
      showToast("Please choose Date of Birth to create your customer account.");
      return;
    }
    if (
      selectedAddressId === "new" &&
      (!line1.trim() || !city.trim() || !pincode.trim())
    ) {
      showToast("Please complete your delivery address.");
      return;
    }

    const chosenAddress: Address =
      selectedAddressId !== "new"
        ? existingAddresses.find((a) => a.id === selectedAddressId)!
        : {
            id: `addr-${Date.now()}`,
            label: "Home",
            recipientName: name.trim(),
            phone: phone.trim(),
            line1: line1.trim(),
            line2: line2.trim() || undefined,
            city: city.trim(),
            state: stateName.trim(),
            pincode: pincode.trim(),
            isDefault: true,
          };

    setSubmitting(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error("Could not load Razorpay Checkout SDK.");
      }
      const orderInit = await createRazorpayOrder();

      const rzp = new window.Razorpay({
        key: orderInit.keyId,
        amount: orderInit.amountPaise,
        currency: orderInit.currency,
        name: settings.shopName || "AMIN Perfumes",
        description: "Luxury Fragrances & Pure Attars",
        order_id: orderInit.razorpayOrderId,
        prefill: {
          name: name.trim(),
          contact: phone.replace(/\D/g, "").slice(-10),
        },
        theme: { color: "#654D3E" },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const created = await verifyRazorpayPayment({
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
              customerName: name.trim(),
              customerPhone: phone.trim(),
              dob,
              address: chosenAddress,
            });
            router.push(
              `/order-success?orderNo=${encodeURIComponent(created.orderNo)}`
            );
          } catch (err) {
            showToast(
              err instanceof Error
                ? err.message
                : "Payment verification failed"
            );
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            showToast("Payment cancelled.");
          },
        },
      });
      rzp.open();
    } catch (err) {
      setSubmitting(false);
      showToast(
        err instanceof Error ? err.message : "Could not start Razorpay checkout"
      );
    }
  };

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-semibold">Your cart is empty</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Add fragrances to your cart before checking out.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-block bg-[#141414] px-8 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-white"
        >
          Shop Perfumes
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF8F4] min-h-screen py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between border-b border-[#E8E2D7] pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
              Express Boutique Checkout
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold">
              Delivery &amp; Razorpay Payment
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-600">
            <Lock className="h-4 w-4 text-[#B88933]" />
            256-bit Encrypted • Atomic Stock Lock
          </div>
        </div>

        <form onSubmit={handleOpenRazorpay} className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            {/* Step 1: Customer Identity (Phone + DOB auth model) */}
            <section className="border border-[#E8E2D7] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold">
                  1. Customer Identity
                </h2>
                {activeCustomer ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Signed in
                  </span>
                ) : (
                  <Link href="/login" className="text-xs font-semibold text-[#B88933] underline">
                    Returning customer? Sign in
                  </Link>
                )}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Merchant"
                    className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                  />
                </div>
                {!activeCustomer && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                      Date of Birth (DD/MM/YYYY — serves as your secure login PIN) *
                    </label>
                    <input
                      type="date"
                      required
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className="mt-1.5 w-full sm:w-64 border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                    />
                    <p className="mt-1 text-[11px] text-neutral-500">
                      First-time checkout automatically creates your account using your phone &amp; hashed DOB.
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Step 2: Delivery Address */}
            <section className="border border-[#E8E2D7] bg-white p-6">
              <h2 className="font-serif text-2xl font-semibold">
                2. Shipping Address
              </h2>

              {existingAddresses.length > 0 && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {existingAddresses.map((addr) => (
                    <label
                      key={addr.id}
                      className={`cursor-pointer border p-4 transition-colors ${
                        selectedAddressId === addr.id
                          ? "border-[#B88933] bg-[#FAF8F4]"
                          : "border-[#E8E2D7]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                          <MapPin className="h-3.5 w-3.5 text-[#B88933]" />
                          {addr.label}
                        </span>
                        <input
                          type="radio"
                          name="address"
                          checked={selectedAddressId === addr.id}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="accent-[#B88933]"
                        />
                      </div>
                      <p className="mt-2 text-xs font-semibold">{addr.recipientName}</p>
                      <p className="mt-0.5 text-xs text-neutral-600">
                        {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
                      </p>
                    </label>
                  ))}

                  <button
                    type="button"
                    onClick={() => setSelectedAddressId("new")}
                    className={`border border-dashed p-4 text-left text-xs font-semibold uppercase tracking-wider ${
                      selectedAddressId === "new"
                        ? "border-[#B88933] bg-[#FAF8F4] text-[#B88933]"
                        : "border-[#E8E2D7] text-neutral-600"
                    }`}
                  >
                    + Ship to a New Address
                  </button>
                </div>
              )}

              {(selectedAddressId === "new" || existingAddresses.length === 0) && (
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                      Flat / Building / Street *
                    </label>
                    <input
                      type="text"
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      placeholder="House no, Building, Street"
                      className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                      Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      value={line2}
                      onChange={(e) => setLine2(e.target.value)}
                      placeholder="Near..."
                      className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                      City *
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Mumbai"
                      className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                        State *
                      </label>
                      <input
                        type="text"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                        Pincode *
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="400001"
                        className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Order Summary Sidebar */}
          <aside className="h-fit border border-[#E8E2D7] bg-white p-6">
            <h2 className="font-serif text-2xl font-semibold">Cart Summary</h2>
            <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.variantId} className="flex items-center gap-3 text-xs">
                  <img
                    src={item.image}
                    alt={item.productName}
                    className="h-12 w-12 rounded border border-[#E8E2D7] object-cover bg-[#F7F4EE]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="truncate font-semibold text-[#141414]">
                      {item.productName}
                    </p>
                    <p className="text-neutral-500">
                      {item.mlSize} × {item.qty}
                    </p>
                  </div>
                  <span className="font-semibold">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-2 border-t border-[#E8E2D7] pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-neutral-600">Subtotal</span>
                <span className="font-semibold">{formatINR(cartSubtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon ({appliedCoupon?.code})</span>
                  <span>-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-neutral-600">Shipping</span>
                <span className="font-semibold">
                  {delivery === 0 ? "FREE" : formatINR(delivery)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E8E2D7] pt-3 text-base font-bold">
                <span>Payable Total</span>
                <span>{formatINR(total)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-ajmal-dark mt-6 w-full py-4 disabled:opacity-60"
            >
              <CreditCard className="h-4 w-4" />
              {submitting
                ? "Opening Razorpay..."
                : `Pay ${formatINR(total)} via Razorpay`}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
              <ShieldCheck className="h-4 w-4 text-[#B88933]" />
              UPI, Cards, Netbanking &amp; Wallets supported
            </p>
          </aside>
        </form>
      </div>
    </div>
  );
}
