"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Package,
  RefreshCw,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { formatINR } from "@/lib/format";
import { OnlineOrder } from "@/lib/types";

function OrderSuccessContent() {
  const params = useSearchParams();
  const orderNo = params.get("orderNo");
  const cfOrderId = params.get("order_id");
  const { orders, verifyCashfreeOrder } = useAppState();

  const [verifying, setVerifying] = useState(Boolean(cfOrderId));
  const [verifiedOrder, setVerifiedOrder] = useState<OnlineOrder | null>(null);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const startedVerifyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!cfOrderId || startedVerifyRef.current === cfOrderId) return;
    startedVerifyRef.current = cfOrderId;
    setVerifying(true);
    setFailedMessage(null);

    void verifyCashfreeOrder(cfOrderId)
      .then((res) => {
        if (res.status === "PAID" && res.order) {
          setVerifiedOrder(res.order);
        } else {
          setFailedMessage(
            res.message ||
              "Your payment could not be completed. No money was charged, and your cart items are preserved."
          );
        }
      })
      .catch((err) => {
        setFailedMessage(
          err instanceof Error
            ? err.message
            : "Could not verify Cashfree payment status."
        );
      })
      .finally(() => setVerifying(false));
  }, [cfOrderId, verifyCashfreeOrder]);

  if (verifying) {
    return (
      <div className="bg-[#FAF8F4] py-20 px-4">
        <div className="mx-auto max-w-md border border-[#E8E2D7] bg-white p-10 text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#B88933]" />
          <h1 className="mt-4 font-serif text-2xl font-semibold text-[#141414]">
            Confirming Payment...
          </h1>
          <p className="mt-2 text-xs text-neutral-500">
            Verifying Cashfree payment confirmation and reserving your fragrances.
          </p>
        </div>
      </div>
    );
  }

  if (failedMessage) {
    return (
      <div className="bg-[#FAF8F4] py-16 px-4">
        <div className="mx-auto max-w-xl border border-amber-300 bg-white p-8 sm:p-10 text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-700">
            <AlertTriangle className="h-9 w-9" />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.26em] text-amber-700">
            Payment Incomplete / Failed
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
            Order Payment Was Not Completed
          </h1>
          <p className="mt-2 text-sm text-neutral-600">{failedMessage}</p>
          <p className="mt-2 text-xs text-neutral-500">
            Your selected items and delivery address are saved safely. You can
            retry payment immediately below.
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/checkout"
              className="inline-flex items-center gap-2 bg-[#141414] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#B88933]"
            >
              <RefreshCw className="h-4 w-4" /> Retry Cashfree Payment
            </Link>
            <Link
              href="/cart"
              className="inline-flex items-center gap-2 border border-[#141414] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#141414] hover:bg-[#FAF8F4]"
            >
              <ShoppingBag className="h-4 w-4" /> Back to Cart
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const order =
    verifiedOrder ??
    (orderNo ? orders.find((o) => o.orderNo === orderNo) : orders[0]);

  return (
    <div className="bg-[#FAF8F4] py-16 px-4">
      <div className="mx-auto max-w-2xl border border-[#E8E2D7] bg-white p-8 sm:p-10 text-center shadow-xs">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-9 w-9" />
        </div>
        <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
          Payment Captured &amp; Confirmed
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#141414]">
          Thank You, {order?.customerName ?? "Connoisseur"}
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Your order{" "}
          <strong className="text-[#141414]">{order?.orderNo}</strong> has been
          confirmed and reserved from our collection.
        </p>

        {order && (
          <div className="mt-7 border border-[#E8E2D7] bg-[#FAF8F4] p-5 text-left text-xs space-y-2.5">
            <div className="flex justify-between">
              <span className="text-neutral-500">Cashfree Reference</span>
              <span className="font-mono font-semibold">
                {order.razorpayPaymentId || order.razorpayOrderId}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Items Ordered</span>
              <span className="font-semibold">
                {order.items.length} item(s)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Total Paid</span>
              <span className="text-sm font-bold text-[#141414]">
                {formatINR(order.total)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 border-t border-[#E8E2D7] pt-2.5 text-[#B88933]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Instant order alert dispatched to store administration</span>
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {order && (
            <Link
              href={`/orders/${order.id}`}
              className="inline-flex items-center gap-2 bg-[#141414] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-[#B88933]"
            >
              <Package className="h-4 w-4" /> Track Order Status
            </Link>
          )}
          <Link
            href="/orders"
            className="border border-[#141414] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#141414] hover:bg-[#FAF8F4]"
          >
            Order History
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function OrderSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-sm text-neutral-500">
          Confirming order details...
        </div>
      }
    >
      <OrderSuccessContent />
    </Suspense>
  );
}
