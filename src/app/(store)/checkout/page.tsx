"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { formatINR } from "@/lib/format";
import { Address } from "@/lib/types";

declare global {
  interface Window {
    Cashfree?: (options: { mode: "production" }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: "_self" | "_blank" | "_modal";
      }) => Promise<{
        error?: { message?: string };
        redirect?: boolean;
        paymentDetails?: { paymentMessage?: string };
      }>;
    };
  }
}

function loadCashfreeScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Cashfree) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://sdk.cashfree.com/js/v3/cashfree.js";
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
    createCashfreeSession,
    verifyCashfreeOrder,
    reportCashfreeIncomplete,
    showToast,
  } = useAppState();

  const [name, setName] = useState(activeCustomer?.name ?? "");
  const [phone, setPhone] = useState(activeCustomer?.phone ?? "");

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
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const pendingCfOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    const onPageHide = () => {
      const orderId = pendingCfOrderIdRef.current;
      if (!orderId || typeof navigator === "undefined" || !navigator.sendBeacon) {
        return;
      }
      const blob = new Blob(
        [
          JSON.stringify({
            orderId,
            status: "INCOMPLETE",
            reason: "Customer closed checkout page before payment completed",
          }),
        ],
        { type: "application/json" }
      );
      navigator.sendBeacon("/api/payments/cashfree/abandon", blob);
      pendingCfOrderIdRef.current = null;
    };
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  useEffect(() => {
    if (!activeCustomer) return;
    if (!name && activeCustomer.name) setName(activeCustomer.name);
    if (!phone && activeCustomer.phone) setPhone(activeCustomer.phone);
    if (
      selectedAddressId === "new" &&
      activeCustomer.addresses.length > 0 &&
      !line1
    ) {
      const def =
        activeCustomer.addresses.find((a) => a.isDefault) ??
        activeCustomer.addresses[0];
      if (def) setSelectedAddressId(def.id);
    }
  }, [activeCustomer, line1, name, phone, selectedAddressId]);

  const discount = appliedCoupon
    ? appliedCoupon.type === "PERCENT"
      ? Math.round((cartSubtotal * appliedCoupon.value) / 100)
      : appliedCoupon.value
    : 0;
  const delivery =
    cartSubtotal === 0 ||
    (settings.freeDeliveryAbove > 0 &&
      cartSubtotal - discount >= settings.freeDeliveryAbove)
      ? 0
      : settings.deliveryCharge;
  const total = Math.max(0, cartSubtotal - discount + delivery);

  const handleStartPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);
    if (!activeCustomer) {
      showToast("Please create an account or sign in first.");
      router.push("/profile?mode=register&next=/checkout");
      return;
    }
    if (!name.trim() || phone.replace(/\D/g, "").length < 10) {
      showToast("Please enter customer name and 10-digit mobile number.");
      return;
    }

    const chosenAddress: Address | undefined =
      selectedAddressId !== "new"
        ? existingAddresses.find((a) => a.id === selectedAddressId)
        : {
            id: `addr-${Date.now()}`,
            label: "Home",
            recipientName: name.trim(),
            phone: phone.trim(),
            line1: line1.trim(),
            line2: line2.trim() || undefined,
            city: city.trim(),
            state: stateName.trim(),
            pincode: pincode.replace(/\D/g, "").slice(0, 6),
            isDefault: true,
          };

    if (
      !chosenAddress ||
      !chosenAddress.line1?.trim() ||
      !chosenAddress.city?.trim() ||
      !chosenAddress.state?.trim() ||
      !/^\d{6}$/.test((chosenAddress.pincode ?? "").trim())
    ) {
      showToast(
        "Shipping address, city, state, and 6-digit pincode are compulsory."
      );
      return;
    }

    setSubmitting(true);
    try {
      const loaded = await loadCashfreeScript();
      if (!loaded || !window.Cashfree) {
        throw new Error("Could not load payment gateway. Please try again.");
      }

      const session = await createCashfreeSession({
        customerName: name.trim(),
        customerPhone: phone.trim(),
        address: chosenAddress,
      });
      pendingCfOrderIdRef.current = session.orderId;

      const cashfree = window.Cashfree({ mode: "production" });
      const result = await cashfree.checkout({
        paymentSessionId: session.paymentSessionId,
        redirectTarget: "_modal",
      });

      if (result?.redirect) {
        // Redirecting to return_url (/order-success?order_id=...)
        pendingCfOrderIdRef.current = null;
        return;
      }

      if (result?.paymentDetails) {
        pendingCfOrderIdRef.current = null;
        const verified = await verifyCashfreeOrder(session.orderId);
        if (verified.status === "PAID" && verified.order) {
          router.push(
            `/order-success?orderNo=${encodeURIComponent(
              verified.order.orderNo
            )}`
          );
          return;
        }
        const failMsg =
          verified.message || "Payment did not complete. Please try again.";
        setPaymentError(failMsg);
        showToast(failMsg);
        setSubmitting(false);
        return;
      }

      // Modal dismissed / failed client-side without completion -> verify & notify Admin
      pendingCfOrderIdRef.current = null;
      const errMsg =
        result?.error?.message ||
        "Payment was closed before completion. You can retry safely below.";
      const fallback = await reportCashfreeIncomplete({
        orderId: session.orderId,
        reason: errMsg,
        status: result?.error ? "FAILED" : "INCOMPLETE",
      });
      if (fallback.status === "PAID" && fallback.order) {
        router.push(
          `/order-success?orderNo=${encodeURIComponent(fallback.order.orderNo)}`
        );
        return;
      }
      setPaymentError(errMsg);
      showToast(errMsg);
      setSubmitting(false);
    } catch (err) {
      setSubmitting(false);
      const msg =
        err instanceof Error
          ? err.message
          : "Could not start payment checkout";
      setPaymentError(msg);
      showToast(msg);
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

  if (!activeCustomer) {
    return (
      <div className="bg-[#FAF8F4] min-h-[70vh] py-16 px-4">
        <div className="mx-auto max-w-lg border border-[#E8E2D7] bg-white p-8 sm:p-10 text-center shadow-sm">
          <Lock className="mx-auto h-10 w-10 text-[#B88933]" />
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.24em] text-[#B88933]">
            Account Required
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
            Create an Account to Place Your Order
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-600">
            For order tracking &amp; delivery security, please create your account
            with your 10-digit mobile number and a 6-digit password before
            completing checkout.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/profile?mode=register&next=/checkout"
              className="btn-ajmal-dark px-7 py-3.5"
            >
              Create Account
            </Link>
            <Link
              href="/login?next=/checkout"
              className="btn-ajmal-outline px-7 py-3.5"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF8F4] min-h-screen py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-center justify-between border-b border-[#E8E2D7] pb-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
              Express Checkout
            </p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold">
              Delivery &amp; Payment
            </h1>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-600">
            <Lock className="h-4 w-4 text-[#B88933]" />
            256-bit Encrypted • Instant Confirmation
          </div>
        </div>

        {paymentError && (
          <div className="mb-6 flex items-start gap-3 border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold uppercase tracking-wider">
                Payment Not Completed
              </p>
              <p className="mt-0.5">{paymentError}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleStartPayment} className="grid gap-8 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            {/* Step 1: Verified Customer Account */}
            <section className="border border-[#E8E2D7] bg-white p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold">
                  1. Customer Identity
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Signed in
                </span>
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
                    maxLength={10}
                    value={phone}
                    onChange={(e) =>
                      setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="10-digit mobile number"
                    className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                  />
                </div>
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
                      required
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
                      required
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
                        required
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
                        inputMode="numeric"
                        required
                        minLength={6}
                        maxLength={6}
                        pattern="\d{6}"
                        value={pincode}
                        onChange={(e) =>
                          setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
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
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.productName}
                      className="h-12 w-12 rounded border border-[#E8E2D7] object-cover bg-[#F7F4EE]"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-[#E8E2D7] bg-[#F7F4EE] text-[#8C705F]/60">
                      <ShoppingBag className="h-4 w-4" />
                    </div>
                  )}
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
                ? "Opening Secure Checkout..."
                : `Pay ${formatINR(total)} Now`}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
              <ShieldCheck className="h-4 w-4 text-[#B88933]" />
              Secure Online Payment • UPI, Cards &amp; Netbanking
            </p>
          </aside>
        </form>
      </div>
    </div>
  );
}
