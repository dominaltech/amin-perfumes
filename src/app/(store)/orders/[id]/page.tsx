"use client";

import React, { use } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";
import { formatDateIST, formatINR } from "@/lib/format";

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { orders } = useAppState();
  const order = orders.find((o) => o.id === id) ?? orders[0];

  if (!order) {
    return (
      <div className="py-20 text-center text-sm text-neutral-500">
        Order not found.
      </div>
    );
  }

  return (
    <div className="bg-white min-h-[75vh]">
      <AccountTabs active="orders" />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-600 hover:text-[#141414]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to My Orders
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-2 border border-[#141414] px-4 py-2 text-xs font-semibold uppercase tracking-wider hover:bg-[#141414] hover:text-white"
          >
            <Printer className="h-3.5 w-3.5" /> Print Invoice
          </button>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            {/* Status Timeline / Incomplete Notice */}
            <section
              className={`border p-6 ${
                order.isIncompleteAttempt
                  ? "border-amber-300 bg-amber-50/40"
                  : "border-[#E8E2D7] bg-[#FAF8F4]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#B88933]">
                    {order.isIncompleteAttempt
                      ? `Checkout Ref ${order.orderNo}`
                      : `Order ${order.orderNo}`}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {formatDateIST(order.createdAt)}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
                    order.isIncompleteAttempt
                      ? "bg-red-100 text-red-700"
                      : "bg-[#141414] text-[#D6B166]"
                  }`}
                >
                  {order.isIncompleteAttempt
                    ? "Order Not Complete"
                    : order.orderStatus}
                </span>
              </div>

              {order.isIncompleteAttempt && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-amber-200 bg-white p-4 text-xs">
                  <div className="flex items-start gap-2.5 text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="font-bold">Payment Failed / Incomplete</p>
                      <p className="mt-0.5 text-neutral-600">
                        {order.failureReason ||
                          "This order is not complete because payment was not finished."}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/checkout"
                    className="inline-flex items-center gap-1.5 bg-[#141414] px-4 py-2 font-semibold uppercase tracking-wider text-white hover:bg-[#654D3E]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry Payment
                  </Link>
                </div>
              )}

              <div className="mt-6 space-y-5">
                {order.timeline.map((step, i) => (
                  <div key={step.status} className="relative flex gap-4">
                    <div className="flex flex-col items-center">
                      {step.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Circle className="h-5 w-5 text-neutral-300" />
                      )}
                      {i < order.timeline.length - 1 && (
                        <div
                          className={`mt-1 h-8 w-px ${
                            step.completed ? "bg-emerald-500" : "bg-[#E8E2D7]"
                          }`}
                        />
                      )}
                    </div>
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          step.completed ? "text-[#141414]" : "text-neutral-400"
                        }`}
                      >
                        {step.label}
                      </p>
                      {step.timestamp && (
                        <p className="text-xs text-neutral-500">{step.timestamp}</p>
                      )}
                      {step.note && (
                        <p className="text-[11px] text-[#B88933]">{step.note}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Items */}
            <section className="border border-[#E8E2D7] p-6">
              <h2 className="font-serif text-2xl font-semibold">Items Ordered</h2>
              <div className="mt-4 divide-y divide-[#F4EFE6]">
                {order.items.map((item) => (
                  <div key={item.variantId} className="flex items-center gap-4 py-4">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-16 w-16 rounded border border-[#E8E2D7] object-cover bg-[#F7F4EE]"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded border border-[#E8E2D7] bg-[#F7F4EE] text-neutral-400">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                    <div className="flex-1">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#B88933]">
                        {item.brand}
                      </p>
                      <p className="font-serif text-lg font-semibold">
                        {item.productName}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {item.mlSize} • SKU {item.sku} • Qty {item.qty}
                      </p>
                    </div>
                    <p className="text-sm font-bold">
                      {formatINR(item.unitPrice * item.qty)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right Column */}
          <aside className="space-y-6">
            <div className="border border-[#E8E2D7] p-6">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B88933]">
                <MapPin className="h-4 w-4" /> Delivery Address
              </h3>
              <p className="mt-3 text-sm font-semibold">
                {order.address.recipientName}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                {order.address.line1}
                {order.address.line2 ? `, ${order.address.line2}` : ""},{" "}
                {order.address.city}, {order.address.state} —{" "}
                {order.address.pincode}
              </p>
              <p className="mt-2 text-xs text-neutral-500">
                Phone: {order.address.phone}
              </p>
            </div>

            <div className="border border-[#E8E2D7] bg-[#FAF8F4] p-6 text-xs space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                Payment &amp; Totals
              </h3>
              <div className="flex justify-between pt-2">
                <span className="text-neutral-600">Subtotal</span>
                <span>{formatINR(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount ({order.couponCode})</span>
                  <span>-{formatINR(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-neutral-600">Shipping</span>
                <span>
                  {order.deliveryCharge === 0
                    ? "FREE"
                    : formatINR(order.deliveryCharge)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E8E2D7] pt-3 text-base font-bold">
                <span>Total Paid</span>
                <span>{formatINR(order.total)}</span>
              </div>
              <div className="pt-2 flex items-center gap-1.5 text-[11px] text-emerald-700">
                <ShieldCheck className="h-4 w-4" />
                <span>
                  Payment {order.paymentStatus} •{" "}
                  {order.razorpayPaymentId ?? order.razorpayOrderId}
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
