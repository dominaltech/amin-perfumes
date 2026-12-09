"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Package, Sparkles } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { formatINR } from "@/lib/format";

function OrderSuccessContent() {
  const params = useSearchParams();
  const orderNo = params.get("orderNo");
  const { orders } = useAppState();
  const order = orders.find((o) => o.orderNo === orderNo) ?? orders[0];

  return (
    <div className="bg-[#FAF8F4] py-16">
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
          Your order <strong className="text-[#141414]">{order?.orderNo}</strong> has
          been confirmed and hand-allocated from our flagship boutique vault.
        </p>

        {order && (
          <div className="mt-7 border border-[#E8E2D7] bg-[#FAF8F4] p-5 text-left text-xs space-y-2.5">
            <div className="flex justify-between">
              <span className="text-neutral-500">Razorpay Reference</span>
              <span className="font-mono font-semibold">{order.razorpayPaymentId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Items Ordered</span>
              <span className="font-semibold">{order.items.length} fragrance(s)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-neutral-500">Total Paid</span>
              <span className="text-sm font-bold text-[#141414]">
                {formatINR(order.total)}
              </span>
            </div>
            <div className="flex items-center gap-1.5 border-t border-[#E8E2D7] pt-2.5 text-[#B88933]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Owner high-priority notification triggered in CRM app</span>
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
            href="/products"
            className="border border-[#141414] px-7 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#141414] hover:bg-[#FAF8F4]"
          >
            Continue Shopping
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
