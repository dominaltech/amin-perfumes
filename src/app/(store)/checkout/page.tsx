"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { storeFetch } from "@/lib/api";
import { computeCouponEligibility } from "@/lib/coupon";
import { computeUniversalDelivery } from "@/lib/delivery";
import { formatINR, normalizeIndianPhoneInput } from "@/lib/format";
import { Address } from "@/lib/types";

interface LiveShippingQuote {
  serviceable: boolean;
  deliveryCharge?: number;
  discoveryDiscount?: number;
  discoveryRewardApplied?: boolean;
  courierName?: string | null;
  zone?: string | null;
  minDays?: number | null;
  maxDays?: number | null;
  estimatedDelivery?: string | null;
  pinCity?: string | null;
  pinState?: string | null;
  source?: string;
  note?: string | null;
  message?: string;
}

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
    products,
    cart,
    cartSubtotal,
    appliedCoupon,
    applyCouponCode,
    clearCoupon,
    settings,
    discoveryRewardAmount,
    activeCustomer,
    authLoading,
    createCashfreeSession,
    verifyCashfreeOrder,
    reportCashfreeIncomplete,
    updateCartQty,
    removeFromCart,
    clearCart,
    refreshCustomerSession,
    showToast,
  } = useAppState();

  const [name, setName] = useState(
    activeCustomer?.name &&
      activeCustomer.name.trim().toLowerCase() !== "customer"
      ? activeCustomer.name
      : ""
  );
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
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [committedNewPin, setCommittedNewPin] = useState("");
  const [stateEditedPin, setStateEditedPin] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);
  const [magicPhase, setMagicPhase] = useState<"idle" | "shimmering" | "revealed">(
    "idle"
  );
  const magicTimerRef = useRef<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<"PREPAID" | "COD">("PREPAID");
  const pendingCfOrderIdRef = useRef<string | null>(null);
  const [locating, setLocating] = useState(false);
  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      showToast("Live location is not supported by your browser.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const data = await storeFetch<{
            line1?: string;
            city?: string;
            state?: string;
            pincode?: string;
          }>(
            "/location/reverse",
            {
              method: "POST",
              body: JSON.stringify({ lat: latitude, lon: longitude }),
            },
            false
          );
          if (data.line1) setLine1(data.line1);
          if (data.city) setCity(data.city);
          if (data.state) setStateName(data.state);
          const pin = String(data.pincode ?? "")
            .replace(/\D/g, "")
            .slice(0, 6);
          if (pin.length === 6) {
            autoLookupPinRef.current = "";
            setPincode(pin);
            setCommittedNewPin("");
          }
          showToast("Live location detected!");
        } catch {
          showToast("Could not fetch address from your location.");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        showToast("Location permission denied. Please enter address manually.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  const initializedAddressRef = useRef(false);
  const initializedIdentityRef = useRef(false);
  const [codConfirmPending, setCodConfirmPending] = useState<{
    address: Address;
    total: number;
  } | null>(null);
  const [codSuccessOrder, setCodSuccessOrder] = useState<{
    orderId: string;
    orderNo: string;
    total: number;
  } | null>(null);
  const autoLookupPinRef = useRef<string>("");
  const [quoteState, setQuoteState] = useState<{
    key: string;
    loading: boolean;
    quote: LiveShippingQuote | null;
  }>({ key: "", loading: false, quote: null });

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
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      if (magicTimerRef.current !== null) {
        window.clearTimeout(magicTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!activeCustomer) return;
    if (!initializedIdentityRef.current) {
      initializedIdentityRef.current = true;
      const savedName = (activeCustomer.name ?? "").trim();
      if (savedName && savedName.toLowerCase() !== "customer") {
        setName(savedName);
      }
      if (activeCustomer.phone) setPhone(activeCustomer.phone);
      try {
        const raw = window.localStorage.getItem(
          `amin_last_checkout_${activeCustomer.phone}`
        );
        if (raw) {
          const prev = JSON.parse(raw) as {
            name?: string;
            pincode?: string;
            city?: string;
            stateName?: string;
            line1?: string;
            line2?: string;
          };
          if (prev.name && prev.name.toLowerCase() !== "customer") {
            setName(prev.name);
          }
          if (prev.pincode && /^\d{6}$/.test(prev.pincode)) {
            setPincode(prev.pincode);
            setCommittedNewPin(prev.pincode);
          }
          if (prev.city) setCity(prev.city);
          if (prev.stateName) setStateName(prev.stateName);
          if (prev.line1) setLine1(prev.line1);
          if (prev.line2) setLine2(prev.line2);
        }
      } catch {
        // ignore storage errors
      }
    }
    if (
      !initializedAddressRef.current &&
      activeCustomer.addresses.length > 0
    ) {
      const matchedStored = line1
        ? activeCustomer.addresses.find(
            (a) =>
              a.line1.trim().toLowerCase() === line1.trim().toLowerCase() &&
              String(a.pincode ?? "").replace(/\D/g, "").slice(-6) ===
                pincode.replace(/\D/g, "").slice(-6)
          )
        : undefined;
      initializedAddressRef.current = true;
      const def =
        matchedStored ??
        activeCustomer.addresses.find((a) => a.isDefault) ??
        activeCustomer.addresses[0];
      if (def) {
        setSelectedAddressId(def.id);
        if (!line1) {
          const cleanDefPin = String(def.pincode ?? "")
            .replace(/\D/g, "")
            .slice(0, 6);
          if (cleanDefPin.length === 6) {
            setPincode(cleanDefPin);
            setCommittedNewPin(cleanDefPin);
            autoLookupPinRef.current = cleanDefPin;
          }
          setCity(def.city ?? "");
          setStateName(def.state ?? "");
          setLine1(def.line1 ?? "");
          setLine2(def.line2 ?? "");
          if (
            def.recipientName &&
            def.recipientName.trim().toLowerCase() !== "customer"
          ) {
            setName((prevName) => prevName.trim() || def.recipientName.trim());
          }
        }
      }
    }
  }, [activeCustomer, line1]);

  const applySavedAddress = (addr: Address) => {
    setSelectedAddressId(addr.id);
    const cleanPin = String(addr.pincode ?? "").replace(/\D/g, "").slice(0, 6);
    setPincode(cleanPin);
    setCommittedNewPin(cleanPin);
    autoLookupPinRef.current = cleanPin;
    setCity(addr.city ?? "");
    setStateName(addr.state ?? "");
    setLine1(addr.line1 ?? "");
    setLine2(addr.line2 ?? "");
    if (
      addr.recipientName &&
      addr.recipientName.trim().toLowerCase() !== "customer"
    ) {
      setName(addr.recipientName.trim());
    }
  };

  const couponEligibility = computeCouponEligibility(
    appliedCoupon,
    cart,
    products
  );
  const discount = couponEligibility.discountAmount;
  const eligibleCouponCode = couponEligibility.eligible
    ? appliedCoupon?.code
    : undefined;

  const activePincode = pincode.replace(/\D/g, "").slice(0, 6);
  const effectivePincode = committedNewPin;
  const activeStateToValidate = stateName.trim();

  const cartSignature = cart.map((c) => `${c.variantId}:${c.qty}`).join(",");
  const quoteKey =
    cartSignature && /^\d{6}$/.test(effectivePincode)
      ? `${effectivePincode}|${activeStateToValidate}|${eligibleCouponCode ?? ""}|${activeCustomer?.id ?? ""}|${cartSignature}`
      : "";

  useEffect(() => {
    if (!quoteKey) return;

    const itemsPayload = cartSignature
      .split(",")
      .filter(Boolean)
      .map((entry) => {
        const [variantId, qtyStr] = entry.split(":");
        return { variantId, qty: Math.max(1, Number(qtyStr) || 1) };
      });

    let cancelled = false;
    const timer = window.setTimeout(() => {
      setQuoteState({ key: quoteKey, loading: true, quote: null });
      storeFetch<LiveShippingQuote>(
        "/shipping/quote",
        {
          method: "POST",
          body: JSON.stringify({
            pincode: effectivePincode,
            ...(activeStateToValidate ? { state: activeStateToValidate } : {}),
            couponCode: eligibleCouponCode,
            items: itemsPayload,
          }),
        },
        false
      )
        .then((res) => {
          if (!cancelled) {
            setQuoteState({ key: quoteKey, loading: false, quote: res });
          }
        })
        .catch(() => {
          if (!cancelled) {
            setQuoteState({ key: quoteKey, loading: false, quote: null });
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    quoteKey,
    effectivePincode,
    activeStateToValidate,
    eligibleCouponCode,
    cartSignature,
  ]);

  const handleSavePincode = async () => {
    const cleanPin = pincode.replace(/\D/g, "").slice(0, 6);
    if (!/^\d{6}$/.test(cleanPin)) {
      showToast("Please enter all 6 digits of your pincode.");
      return;
    }
    if (magicTimerRef.current !== null) {
      window.clearTimeout(magicTimerRef.current);
      magicTimerRef.current = null;
    }

    setSavingPin(true);
    setMagicPhase("shimmering");
    setStateEditedPin(null);

    const itemsPayload = cartSignature
      .split(",")
      .filter(Boolean)
      .map((entry) => {
        const [variantId, qtyStr] = entry.split(":");
        return { variantId, qty: Math.max(1, Number(qtyStr) || 1) };
      });
    const nextQuoteKey = `${cleanPin}||${appliedCoupon?.code ?? ""}|${activeCustomer?.id ?? ""}|${cartSignature}`;

    try {
      const [res] = await Promise.all([
        storeFetch<LiveShippingQuote>(
          "/shipping/quote",
          {
            method: "POST",
            body: JSON.stringify({
              pincode: cleanPin,
              couponCode: appliedCoupon?.code,
              items: itemsPayload,
            }),
          },
          false
        ),
        new Promise<void>((resolve) => {
          magicTimerRef.current = window.setTimeout(resolve, 550);
        }),
      ]);

      setCommittedNewPin(cleanPin);
      setQuoteState({ key: nextQuoteKey, loading: false, quote: res });

      if (res.serviceable) {
        if (res.pinCity) setCity(res.pinCity);
        if (res.pinState) setStateName(res.pinState);
        setMagicPhase("revealed");
        magicTimerRef.current = window.setTimeout(() => {
          setMagicPhase("idle");
        }, 1100);
      } else {
        setCity("");
        setStateName("");
        setMagicPhase("idle");
      }
    } catch {
      setMagicPhase("idle");
      showToast("Could not verify pincode. Please try again.");
    } finally {
      setSavingPin(false);
    }
  };

  useEffect(() => {
    if (
      /^\d{6}$/.test(pincode) &&
      pincode !== committedNewPin &&
      autoLookupPinRef.current !== pincode &&
      !savingPin
    ) {
      autoLookupPinRef.current = pincode;
      void handleSavePincode();
    }
  });

  const quoteLoading =
    savingPin ||
    Boolean(quoteKey && (quoteState.key !== quoteKey || quoteState.loading));
  const liveQuote = quoteState.key === quoteKey ? quoteState.quote : null;

  const effectiveDiscoveryDiscount =
    liveQuote?.discoveryDiscount != null
      ? liveQuote.discoveryDiscount
      : discoveryRewardAmount;
  const delivery = computeUniversalDelivery(cartSubtotal, settings);
  const deliveryCharge =
    liveQuote?.deliveryCharge != null
      ? Math.max(0, liveQuote.deliveryCharge)
      : delivery.charge;
  const isDeliveryFree = deliveryCharge <= 0;
  const subtotalAfterDiscounts = Math.max(
    0,
    cartSubtotal - discount - effectiveDiscoveryDiscount
  );
  const total = subtotalAfterDiscounts + deliveryCharge;
  const incompleteNewPin = pincode.length > 0 && pincode.length < 6;
  const pinPendingSave =
    /^\d{6}$/.test(activePincode) && committedNewPin !== activePincode;
  const pincodeUnserviceable =
    /^\d{6}$/.test(effectivePincode) && liveQuote?.serviceable === false;
  const pincodeMissingOrIncomplete = !/^\d{6}$/.test(effectivePincode);
  const payDisabled =
    submitting ||
    quoteLoading ||
    pincodeMissingOrIncomplete ||
    pincodeUnserviceable;

  const handleStartPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentError(null);
    if (!activeCustomer) {
      showToast("Please create an account or sign in first.");
      router.push("/login?mode=register&next=/checkout");
      return;
    }
    if (!name.trim() || phone.replace(/\D/g, "").length < 10) {
      showToast("Please enter customer name and 10-digit mobile number.");
      return;
    }

    const chosenAddress: Address = {
      id:
        selectedAddressId !== "new"
          ? selectedAddressId
          : `addr-${Date.now()}`,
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

    if (pincodeUnserviceable) {
      showToast(
        liveQuote?.message ||
        "Delivery is unavailable for this pincode. Please check another pincode."
      );
      return;
    }

    setSubmitting(true);
    try {
      const isFullCod =
        settings.codEnabled !== false &&
        paymentMode === "COD" &&
        Number(settings.codAdvanceAmount ?? 0) === 0;

      if (isFullCod) {
        try {
          window.localStorage.setItem(
            `amin_last_checkout_${activeCustomer.phone}`,
            JSON.stringify({
              name: name.trim(),
              pincode: chosenAddress.pincode,
              city: chosenAddress.city,
              stateName: chosenAddress.state,
              line1: chosenAddress.line1,
              line2: chosenAddress.line2 ?? "",
            })
          );
        } catch {
          // ignore storage errors
        }
        setSubmitting(false);
        setCodConfirmPending({
          address: chosenAddress,
          total: total + Number(settings.codExtraCharge ?? 0),
        });
        return;
      }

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

  useEffect(() => {
    if (!codSuccessOrder) return;
    const timer = window.setTimeout(() => {
      window.location.href = `/orders/${codSuccessOrder.orderId}`;
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [codSuccessOrder]);

  if (codSuccessOrder) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="w-full max-w-sm rounded-xl border border-[#E8E2D7] bg-white p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h2 className="mt-4 font-serif text-2xl font-semibold text-[#141414]">
            Congratulations!
          </h2>
          <p className="mt-1 text-sm font-semibold text-emerald-700">
            Order Confirmed
          </p>
          <p className="mt-2 text-xs text-neutral-600">
            Order{" "}
            <span className="font-semibold text-[#141414]">
              {codSuccessOrder.orderNo}
            </span>{" "}
            • {formatINR(codSuccessOrder.total)}
          </p>
          <p className="mt-1 text-[11px] text-neutral-500">
            {new Date().toLocaleString("en-IN", {
              timeZone: "Asia/Kolkata",
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: true,
            })}
          </p>
          <p className="mt-4 text-[11px] text-neutral-400">
            Opening your order details...
          </p>
        </div>
      </div>
    );
  }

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

  if (authLoading) {
    return (
      <div className="bg-[#FAF8F4] min-h-[70vh] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#B88933]" />
          <p className="text-xs font-semibold uppercase tracking-widest text-neutral-600">
            Restoring your session...
          </p>
        </div>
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
            with your 10-digit mobile number and Date of Birth before
            completing checkout.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/login?mode=register&next=/checkout"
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
                    placeholder="Enter your name..."
                    className="mt-1.5 w-full border border-[#E8E2D7] px-3.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    required
                    value={phone}
                    onChange={(e) =>
                      setPhone(normalizeIndianPhoneInput(e.target.value, phone))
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
                      className={`cursor-pointer border p-4 transition-colors ${selectedAddressId === addr.id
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
                          onChange={() => applySavedAddress(addr)}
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
                    onClick={() => {
                      setSelectedAddressId("new");
                      setPincode("");
                      setCommittedNewPin("");
                      autoLookupPinRef.current = "";
                      setCity("");
                      setStateName("");
                      setLine1("");
                      setLine2("");
                    }}
                    className={`border border-dashed p-4 text-left text-xs font-semibold uppercase tracking-wider ${selectedAddressId === "new"
                        ? "border-[#B88933] bg-[#FAF8F4] text-[#B88933]"
                        : "border-[#E8E2D7] text-neutral-600"
                      }`}
                  >
                    + Use New Address
                  </button>
                </div>
              )}

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                    Pincode *
                  </label>
                  <div
                    className={`mt-1.5 flex items-stretch overflow-hidden border transition-colors ${incompleteNewPin || pincodeUnserviceable
                        ? "border-red-500 bg-red-50/40 focus-within:border-red-600"
                        : "border-[#E8E2D7] bg-white focus-within:border-[#654D3E]"
                      }`}
                  >
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      minLength={6}
                      maxLength={6}
                      pattern="\d{6}"
                      value={pincode}
                      onChange={(e) => {
                        const nextPin = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 6);
                        setPincode(nextPin);
                        setStateEditedPin(null);
                        if (nextPin !== committedNewPin) {
                          setCommittedNewPin("");
                          setMagicPhase("idle");
                        }
                        if (nextPin.length < 6) {
                          autoLookupPinRef.current = "";
                        }
                      }}
                      placeholder="Enter 6 digit pincode"
                      className={`min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm outline-none ${incompleteNewPin || pincodeUnserviceable
                          ? "text-red-900"
                          : ""
                        }`}
                    />
                    {savingPin && (
                      <span className="inline-flex shrink-0 items-center px-3 text-neutral-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </span>
                    )}
                    {!savingPin &&
                      committedNewPin === pincode &&
                      pincode.length === 6 &&
                      liveQuote?.serviceable && (
                        <span className="inline-flex shrink-0 items-center px-3 text-emerald-600">
                          <CheckCircle2 className="h-4 w-4" />
                        </span>
                      )}
                  </div>
                  {incompleteNewPin && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      Please enter all 6 digits of your pincode.
                    </p>
                  )}
                  {pinPendingSave && !savingPin && (
                    <p className="mt-1 text-[11px] font-medium text-[#8C705F]">
                      Click Save to verify pincode &amp; auto-fill City and State.
                    </p>
                  )}
                  {!incompleteNewPin && !pinPendingSave && pincodeUnserviceable && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      {liveQuote?.message ||
                        `Invalid or unserviceable pincode (${effectivePincode}).`}
                    </p>
                  )}
                  {!incompleteNewPin &&
                    !pinPendingSave &&
                    liveQuote?.serviceable &&
                    /^\d{6}$/.test(effectivePincode) &&
                    (liveQuote.pinCity || liveQuote.pinState) && (
                      <p className="mt-1 text-[11px] font-medium text-emerald-700">
                        Serviceable area:{" "}
                        {[liveQuote.pinCity, liveQuote.pinState]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                </div>
                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                    <span>City / District *</span>
                    {magicPhase === "shimmering" && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium normal-case text-[#B88933]">
                        <Sparkles className="h-3 w-3 animate-pulse" />
                        Detecting...
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    value={magicPhase === "shimmering" ? "" : city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={
                      magicPhase === "shimmering"
                        ? "Detecting city..."
                        : "Auto-filled from Pincode"
                    }
                    className={`mt-1.5 w-full border px-3.5 py-2.5 text-sm outline-none transition-all ${magicPhase === "shimmering"
                        ? "animate-magic-shimmer border-[#B88933]/70 ring-1 ring-[#B88933]/20"
                        : magicPhase === "revealed"
                          ? "animate-magic-reveal border-[#B88933]"
                          : "border-[#E8E2D7] focus:border-[#B88933]"
                      }`}
                  />
                </div>
                <div>
                  <label className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                    <span>State *</span>
                    {magicPhase === "shimmering" && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium normal-case text-[#B88933]">
                        <Sparkles className="h-3 w-3 animate-pulse" />
                        Detecting...
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    value={magicPhase === "shimmering" ? "" : stateName}
                    onChange={(e) => {
                      setStateName(e.target.value);
                      setStateEditedPin(effectivePincode);
                    }}
                    placeholder={
                      magicPhase === "shimmering"
                        ? "Detecting state..."
                        : "Auto-filled from Pincode"
                    }
                    className={`mt-1.5 w-full border px-3.5 py-2.5 text-sm outline-none transition-all ${pincodeUnserviceable && stateEditedPin === effectivePincode
                        ? "border-red-500 bg-red-50/40 text-red-900 focus:border-red-600"
                        : magicPhase === "shimmering"
                          ? "animate-magic-shimmer border-[#B88933]/70 ring-1 ring-[#B88933]/20"
                          : magicPhase === "revealed"
                            ? "animate-magic-reveal border-[#B88933]"
                            : "border-[#E8E2D7] focus:border-[#B88933]"
                      }`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                      Flat / Building / Street *
                    </label>
                    <button
                      type="button"
                      onClick={handleDetectLocation}
                      disabled={locating}
                      className="inline-flex items-center gap-1 rounded border border-[#C5A059] bg-[#FAF8F4] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A6421] transition hover:bg-[#F4EFE6] disabled:opacity-50"
                    >
                      {locating ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <MapPin className="h-3 w-3" />
                      )}
                      {locating ? "Detecting..." : "Use Live Location"}
                    </button>
                  </div>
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
              </div>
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
                    <p className="text-neutral-500">{item.mlSize}</p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="inline-flex items-center border border-[#E8E2D7] bg-[#FAF8F4]">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.variantId, item.qty - 1)
                          }
                          aria-label="Decrease quantity"
                          className="px-2 py-1 hover:bg-[#EFE9E3]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-[11px] font-semibold">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.variantId, item.qty + 1)
                          }
                          aria-label="Increase quantity"
                          className="px-2 py-1 hover:bg-[#EFE9E3]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        aria-label={`Remove ${item.productName}`}
                        className="p-1 text-neutral-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <span className="font-semibold">
                    {formatINR(item.price * item.qty)}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-[#E8E2D7] pt-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#B88933]" />
                  <input
                    type="text"
                    readOnly={Boolean(appliedCoupon)}
                    value={appliedCoupon ? appliedCoupon.code : couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (!appliedCoupon && couponInput.trim()) {
                          void applyCouponCode(couponInput).then((res) =>
                            setCouponFeedback(res.message)
                          );
                        }
                      }
                    }}
                    placeholder="Have a coupon code?"
                    className={`w-full border border-[#E8E2D7] py-2 pl-9 pr-3 text-xs uppercase outline-none placeholder:normal-case ${
                      appliedCoupon
                        ? "bg-[#FAF8F4] font-semibold text-[#654D3E]"
                        : "bg-white focus:border-[#B88933]"
                    }`}
                  />
                </div>
                <button
                  type="button"
                  disabled={Boolean(appliedCoupon) || !couponInput.trim()}
                  onClick={async () => {
                    if (!couponInput.trim()) return;
                    const res = await applyCouponCode(couponInput);
                    setCouponFeedback(res.message);
                  }}
                  className="btn-ajmal-dark px-4 text-[11px] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {appliedCoupon ? "Applied" : "Apply"}
                </button>
              </div>
              {couponFeedback && (
                <p className="mt-1.5 text-[11px] font-medium text-[#B88933]">
                  {couponFeedback}
                </p>
              )}
              {appliedCoupon && (
                <div className="mt-2 flex items-center justify-between bg-[#E6D6B8]/40 px-3 py-1.5 text-[11px]">
                  <span>
                    <strong>{appliedCoupon.code}</strong>{" "}
                    {discount > 0 ? `(-${formatINR(discount)})` : "(Not eligible for items)"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearCoupon();
                      setCouponInput("");
                      setCouponFeedback(null);
                    }}
                    className="underline text-neutral-600"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 space-y-2 border-t border-[#E8E2D7] pt-4 text-xs">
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
              {effectiveDiscoveryDiscount > 0 && (
                <div className="rounded border border-emerald-200 bg-emerald-50/90 px-3 py-2 text-[11px] text-emerald-900">
                  <div className="flex justify-between font-bold text-emerald-800">
                    <span>Discovery Set Credit</span>
                    <span>-{formatINR(effectiveDiscoveryDiscount)}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-emerald-700">
                    One-time Perfume credit unlocked from your Discovery Set purchase (valid 30 days on this phone number).
                  </p>
                </div>
              )}
              <div className="flex justify-between items-center">
                <span className="text-neutral-600">Delivery Across India</span>
                <span className="font-semibold">
                  {quoteLoading ? (
                    <span className="inline-flex items-center gap-1 text-neutral-500">
                      <Loader2 className="h-3 w-3 animate-spin" /> Checking...
                    </span>
                  ) : incompleteNewPin || pincodeUnserviceable ? (
                    <span className="text-red-600">Invalid Pincode</span>
                  ) : isDeliveryFree ? (
                    <span className="text-emerald-700">FREE</span>
                  ) : (
                    <span className="text-[#141414]">
                      {formatINR(deliveryCharge)}
                    </span>
                  )}
                </span>
              </div>
              {isDeliveryFree ? (
                <div className="flex items-center justify-center gap-1.5 rounded border border-[#D9C7B2] bg-white px-3 py-2 text-[11px] font-semibold text-emerald-700">
                  <Truck className="h-3.5 w-3.5 text-[#B88933]" />
                  Free Delivery Across India
                </div>
              ) : delivery.remainingForFree > 0 ? (
                <div className="flex items-center justify-center gap-1.5 rounded border border-[#D9C7B2] bg-[#FAF6F0] px-3 py-2 text-[11px] font-medium text-[#654D3E]">
                  <Truck className="h-3.5 w-3.5 text-[#B88933]" />
                  Add <strong>{formatINR(delivery.remainingForFree)}</strong> more for Free Delivery
                </div>
              ) : null}
              {liveQuote?.serviceable &&
                /^\d{6}$/.test(effectivePincode) &&
                liveQuote.estimatedDelivery && (
                  <div className="rounded border border-[#E8E2D7] bg-[#FAF8F4] px-3 py-2 text-[11px] text-neutral-700">
                    <p className="flex items-center gap-1.5 font-semibold text-[#141414]">
                      <Truck className="h-3.5 w-3.5 shrink-0 text-[#B88933]" />
                      {liveQuote.estimatedDelivery}
                    </p>
                    {liveQuote.note && (
                      <p className="mt-0.5 text-[10px] text-amber-700">
                        {liveQuote.note}
                      </p>
                    )}
                  </div>
                )}
              {(incompleteNewPin || pincodeUnserviceable) && (
                <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                  {incompleteNewPin
                    ? "Enter a valid 6-digit pincode to continue."
                    : liveQuote?.message ||
                    `Delivery is unavailable for pincode ${effectivePincode}.`}
                </div>
              )}
              {(() => {
                const codAdvance = Math.max(
                  0,
                  Number(settings.codAdvanceAmount ?? 0)
                );
                const codEnabled =
                  settings.codEnabled !== false && codAdvance <= 0;
                const prepaidType =
                  settings.prepaidDiscountType === "FLAT" ? "FLAT" : "PERCENT";
                const prepaidPct = Math.max(
                  0,
                  Number(settings.prepaidDiscountPercent ?? 0)
                );
                const prepaidFlat = Math.max(
                  0,
                  Number(settings.prepaidDiscountFlat ?? 0)
                );
                const codFee = Math.max(0, Number(settings.codExtraCharge ?? 0));
                const rawPrepaidDiscount =
                  prepaidType === "FLAT"
                    ? prepaidFlat
                    : Math.round((cartSubtotal * prepaidPct) / 100);
                const prepaidDiscountAmt = Math.min(
                  subtotalAfterDiscounts,
                  rawPrepaidDiscount
                );
                const prepaidTotal =
                  Math.max(0, subtotalAfterDiscounts - prepaidDiscountAmt) +
                  deliveryCharge;
                const codTotal = total + codFee;
                const diffAmt = Math.max(0, codTotal - prepaidTotal);
                const codPayNow =
                  codAdvance > 0 ? Math.min(codTotal, codAdvance) : 0;
                const codBalance = Math.max(0, codTotal - codPayNow);
                const isCod = codEnabled && paymentMode === "COD";

                return (
                  <>
                    {codEnabled && (
                      <div className="space-y-2 border-t border-[#E8E2D7] pt-3">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                          Payment Mode
                        </p>
                        <button
                          type="button"
                          onClick={() => setPaymentMode("PREPAID")}
                          className={`w-full rounded-lg border p-3 text-left transition-colors ${!isCod
                              ? "border-[#B88933] bg-[#FAF8F4]"
                              : "border-[#E8E2D7] bg-white"
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#141414]">
                              Prepaid (Online)
                            </span>
                            <span className="text-sm font-bold text-[#141414]">
                              {formatINR(prepaidTotal)}
                            </span>
                          </div>
                          {prepaidDiscountAmt > 0 && (
                            <p className="mt-1 inline-block rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              {prepaidType === "FLAT"
                                ? `Save Flat ${formatINR(prepaidDiscountAmt)} on Prepaid`
                                : `Save ${prepaidPct}% (${formatINR(prepaidDiscountAmt)}) on Prepaid`}
                            </p>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaymentMode("COD")}
                          className={`w-full rounded-lg border p-3 text-left transition-colors ${isCod
                              ? "border-[#B88933] bg-[#FAF8F4]"
                              : "border-[#E8E2D7] bg-white"
                            }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#141414]">
                              Cash on Delivery (COD)
                            </span>
                            <span className="text-sm font-bold text-[#141414]">
                              {formatINR(codTotal)}
                            </span>
                          </div>
                          <div className="mt-1 space-y-0.5 text-[10px] text-neutral-600">
                            {codFee > 0 && (
                              <p>Includes {formatINR(codFee)} COD handling fee</p>
                            )}
                            {diffAmt > 0 && (
                              <p className="font-semibold text-amber-700">
                                {formatINR(diffAmt)} more than Prepaid
                              </p>
                            )}
                            {codAdvance > 0 && (
                              <p className="font-semibold text-[#141414]">
                                Pay {formatINR(codPayNow)} online now •{" "}
                                {formatINR(codBalance)} on delivery
                              </p>
                            )}
                          </div>
                        </button>
                      </div>
                    )}

                    <div className="flex justify-between border-t border-[#E8E2D7] pt-3 text-base font-bold">
                      <span>{isCod ? "COD Total" : "Payable Total"}</span>
                      <span>{formatINR(isCod ? codTotal : prepaidTotal)}</span>
                    </div>
                  </>
                );
              })()}
            </div>

            <button
              type="submit"
              disabled={payDisabled}
              className="btn-ajmal-dark mt-6 w-full py-4 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CreditCard className="h-4 w-4" />
              {submitting
                ? "Opening Secure Checkout..."
                : settings.codEnabled !== false && paymentMode === "COD"
                  ? Number(settings.codAdvanceAmount ?? 0) > 0
                    ? `Pay ${formatINR(
                      Math.min(
                        total + Number(settings.codExtraCharge ?? 0),
                        Number(settings.codAdvanceAmount ?? 0)
                      )
                    )} Advance to Confirm COD`
                    : `Confirm COD Order (${formatINR(
                      total + Number(settings.codExtraCharge ?? 0)
                    )})`
                  : `Pay ${formatINR(
                    Math.max(
                      0,
                      subtotalAfterDiscounts -
                        Math.min(
                          subtotalAfterDiscounts,
                          settings.prepaidDiscountType === "FLAT"
                            ? Math.max(0, Number(settings.prepaidDiscountFlat ?? 0))
                            : Math.round(
                                (cartSubtotal *
                                  Math.max(
                                    0,
                                    Number(settings.prepaidDiscountPercent ?? 0)
                                  )) /
                                  100
                              )
                        )
                    ) + deliveryCharge
                  )} Now`}
            </button>

            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
              <ShieldCheck className="h-4 w-4 text-[#B88933]" />
              Secure Online Payment • UPI, Cards &amp; Netbanking
            </p>
          </aside>
        </form>
      </div>

      {codConfirmPending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#E8E2D7] bg-white p-6 text-center shadow-2xl">
            <h2 className="font-serif text-2xl font-semibold text-[#141414]">
              Confirm and Place Order?
            </h2>
            <p className="mt-2 text-xs text-neutral-600">
              Place Cash on Delivery order for{" "}
              <strong className="text-[#141414]">
                {formatINR(codConfirmPending.total)}
              </strong>{" "}
              to{" "}
              <span className="font-medium">
                {codConfirmPending.address.city},{" "}
                {codConfirmPending.address.pincode}
              </span>
              ?
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={async () => {
                  const chosen = codConfirmPending.address;
                  setCodConfirmPending(null);
                  setSubmitting(true);
                  try {
                    const res = await storeFetch<{
                      orderId: string;
                      orderNo: string;
                      total: number;
                      paymentMode: string;
                    }>(
                      "/orders/cod",
                      {
                        method: "POST",
                        body: JSON.stringify({
                          items: cart.map((c) => ({
                            variantId: c.variantId,
                            qty: c.qty,
                          })),
                          couponCode: eligibleCouponCode,
                          address: chosen,
                        }),
                      },
                      true
                    );
                    clearCart();
                    void refreshCustomerSession();
                    setCodSuccessOrder({
                      orderId: res.orderId,
                      orderNo: res.orderNo,
                      total: res.total,
                    });
                    showToast(`COD Order ${res.orderNo} confirmed!`);
                  } catch (err) {
                    setPaymentError(
                      err instanceof Error
                        ? err.message
                        : "Could not place COD order."
                    );
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="btn-ajmal-dark w-full py-3 disabled:opacity-50"
              >
                {submitting ? "Placing Order..." : "Confirm and Place Order"}
              </button>
              <button
                type="button"
                onClick={() => setCodConfirmPending(null)}
                className="w-full border border-[#E8E2D7] py-2.5 text-xs font-semibold uppercase tracking-wider text-neutral-600 hover:border-[#B88933]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
