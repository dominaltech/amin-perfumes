"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { storeFetch } from "@/lib/api";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";
import { OrderItemReviewBox } from "@/components/store/OrderItemReviewBox";
import { formatDateIST, formatINR } from "@/lib/format";
import { ProductReview } from "@/lib/types";

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { orders, activeCustomer, authLoading, refreshOrderTracking } = useAppState();
  const order = orders.find((o) => o.id === id);
  const [refreshingTrack, setRefreshingTrack] = useState(false);
  const [myReviews, setMyReviews] = useState<Record<string, ProductReview>>({});

  useEffect(() => {
    if (!activeCustomer) {
      setMyReviews({});
      return;
    }
    let cancelled = false;
    storeFetch<{ reviews?: ProductReview[] }>("/reviews?my=1", {
      cache: "no-store",
    })
      .then((res) => {
        if (cancelled) return;
        const map: Record<string, ProductReview> = {};
        for (const r of res.reviews ?? []) {
          if (r.productId) map[r.productId] = r;
        }
        setMyReviews(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeCustomer]);
  const trackOrderId = order?.id;
  const trackHasShipment = Boolean(order?.awbCode || order?.shipprimeOrderId);
  const trackIsAttempt = order?.isIncompleteAttempt;

  const trackIsTerminal =
    order?.orderStatus === "DELIVERED" || order?.orderStatus === "CANCELLED";

  useEffect(() => {
    if (!trackOrderId || trackIsAttempt || !trackHasShipment) return;
    void refreshOrderTracking(trackOrderId, false);
    if (trackIsTerminal) return;
    const timer = window.setInterval(() => {
      void refreshOrderTracking(trackOrderId, false);
    }, 15000);
    return () => window.clearInterval(timer);
  }, [
    trackOrderId,
    trackHasShipment,
    trackIsAttempt,
    trackIsTerminal,
    refreshOrderTracking,
  ]);

  const handleRefreshTracking = async () => {
    if (!order) return;
    setRefreshingTrack(true);
    try {
      await refreshOrderTracking(order.id, true);
    } finally {
      setRefreshingTrack(false);
    }
  };

  if (!order) {
    if (authLoading) {
      return (
        <div className="py-20 text-center text-xs uppercase tracking-widest text-neutral-500">
          Loading order details...
        </div>
      );
    }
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
                {(() => {
                  const spStatus = String(
                    order.shipprimeStatus ?? ""
                  ).toUpperCase();
                  const isCancelled =
                    order.orderStatus === "CANCELLED" ||
                    spStatus.includes("CANCEL");
                  const rank: Record<string, number> = {
                    PLACED: 1,
                    CONFIRMED: 2,
                    PACKED: 3,
                    MANIFESTED: 3,
                    SHIPPED: 4,
                    IN_TRANSIT: 4,
                    OUT_FOR_DELIVERY: 4,
                    DELIVERED: 5,
                  };
                  const currentRank = Math.max(
                    rank[order.orderStatus] ?? 1,
                    rank[spStatus] ?? 0
                  );
                  const displayTimeline = isCancelled
                    ? [
                        order.timeline[0] ?? {
                          status: "PLACED",
                          label: "Order Placed",
                          completed: true,
                        },
                        {
                          status: "CANCELLED",
                          label: "Cancelled",
                          completed: true,
                          timestamp: undefined,
                          note: order.shipprimeStatus || undefined,
                        },
                      ]
                    : order.timeline.map((step) => ({
                        ...step,
                        completed:
                          step.completed ||
                          (rank[step.status] ?? 99) <= currentRank,
                      }));
                  return displayTimeline.map((step, i) => (
                    <div key={step.status} className="relative flex gap-4">
                      <div className="flex flex-col items-center">
                        {step.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <Circle className="h-5 w-5 text-neutral-300" />
                        )}
                        {i < displayTimeline.length - 1 && (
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
                          <p className="text-xs text-neutral-500">
                            {step.timestamp}
                          </p>
                        )}
                        {step.note &&
                          (order.trackingUrl &&
                          step.note.toUpperCase().includes("AWB") ? (
                            <a
                              href={order.trackingUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B88933] underline-offset-2 hover:underline"
                            >
                              {step.note} <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          ) : (
                            <p className="text-[11px] text-[#B88933]">
                              {step.note}
                            </p>
                          ))}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </section>

            {/* ShipPrime Courier & Live Tracking */}
            {!order.isIncompleteAttempt &&
              (order.awbCode ||
                order.courierName ||
                order.shipprimeStatus ||
                order.shipprimeOrderId) && (
                <section className="border border-[#E8E2D7] bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4EFE6] pb-3">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-[#B88933]" />
                      <h2 className="font-serif text-xl font-semibold">
                        Courier &amp; Live Tracking
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      {(order.awbCode || order.shipprimeOrderId) && (
                        <button
                          type="button"
                          onClick={() => void handleRefreshTracking()}
                          disabled={refreshingTrack}
                          className="no-print inline-flex items-center gap-1.5 border border-[#E8E2D7] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider hover:border-[#B88933] disabled:opacity-60"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${
                              refreshingTrack ? "animate-spin" : ""
                            }`}
                          />
                          Refresh
                        </button>
                      )}
                      {order.trackingUrl && (
                        <a
                          href={order.trackingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="no-print inline-flex items-center gap-1.5 bg-[#141414] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D6B166] hover:bg-[#B88933] hover:text-white"
                        >
                          Track Link <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
                    <div className="border border-[#F4EFE6] bg-[#FAF8F4] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                        Courier Partner
                      </p>
                      <p className="mt-1 font-semibold text-[#141414]">
                        {order.courierName || "Standard Courier"}
                      </p>
                    </div>
                    <div className="border border-[#F4EFE6] bg-[#FAF8F4] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                        AWB Tracking No.
                      </p>
                      <p className="mt-1 font-mono font-semibold text-[#141414]">
                        {order.awbCode && order.trackingUrl ? (
                          <a
                            href={order.trackingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 underline-offset-2 hover:text-[#B88933] hover:underline"
                          >
                            {order.awbCode}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          order.awbCode || "Assigning soon"
                        )}
                      </p>
                    </div>
                    <div className="border border-[#F4EFE6] bg-[#FAF8F4] p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                        Shipment Status
                      </p>
                      <p className="mt-1 font-semibold text-[#B88933]">
                        {order.shipprimeStatus || order.orderStatus}
                        {order.estimatedDelivery
                          ? ` • Est. ${order.estimatedDelivery}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  {order.trackingEvents && order.trackingEvents.length > 0 && (
                    <div className="mt-4 space-y-2.5 border-t border-[#F4EFE6] pt-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                        Tracking Checkpoints
                      </p>
                      <div className="space-y-2">
                        {order.trackingEvents.map((ev, idx) => (
                          <div
                            key={`${ev.date}-${idx}`}
                            className="flex items-start justify-between gap-3 border-l-2 border-[#C5A059] pl-3 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#141414]">
                                {ev.activity || ev.status}
                              </p>
                              {ev.location && (
                                <p className="text-[11px] text-neutral-500">
                                  {ev.location}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-neutral-400">
                              {ev.date}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              )}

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

              {!order.isIncompleteAttempt &&
                order.orderStatus !== "CANCELLED" && (
                  <OrderItemReviewBox
                    orderId={order.id}
                    orderNo={order.orderNo}
                    defaultName={
                      activeCustomer?.name || order.customerName || ""
                    }
                    items={order.items}
                    myReviews={myReviews}
                    onSaved={(rev) => {
                      if (rev.productId) {
                        setMyReviews((prev) => ({
                          ...prev,
                          [rev.productId!]: rev,
                        }));
                      }
                    }}
                  />
                )}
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

            {!order.isIncompleteAttempt &&
              order.orderStatus !== "CANCELLED" && (
                <div className="border border-[#E8E2D7] bg-[#FAF8F4] p-5 text-xs space-y-3">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#141414]">
                      Returns &amp; Support
                    </h3>
                    <p className="mt-1 text-[11px] text-neutral-600">
                      Need help or want to request a return? Contact us within 7
                      business days of delivery:
                    </p>
                  </div>
                  <div className="space-y-2">
                    <a
                      href="tel:+917020754990"
                      className="flex w-full items-center gap-2 rounded border border-[#E8E2D7] bg-white px-3 py-2 font-semibold text-[#141414] hover:border-[#B88933]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#B88933]" />
                      +91 70207 54990
                    </a>
                    <a
                      href={`mailto:support@aminperfumes.in?subject=${encodeURIComponent(
                        `Return Request — Order ${order.orderNo}`
                      )}&body=${encodeURIComponent(
                        `Hello AMiN Perfumes,\n\nI would like to request a return for my order ${order.orderNo} (${formatINR(
                          order.total
                        )}).\n\nReason:\n`
                      )}`}
                      className="flex w-full items-center gap-2 rounded border border-[#E8E2D7] bg-white px-3 py-2 font-semibold text-[#141414] hover:border-[#B88933]"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#B88933]" />
                      Email Return Request
                    </a>
                    <a
                      href={`https://wa.me/917020754990?text=${encodeURIComponent(
                        `Hello AMiN Perfumes, I would like to request a return for Order ${order.orderNo} (${formatINR(
                          order.total
                        )}).`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex w-full items-center justify-center gap-2 rounded bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp Return Request
                    </a>
                  </div>
                  <Link
                    href="/refund-return-policy"
                    className="block text-center text-[11px] font-medium text-[#8A6421] underline underline-offset-2"
                  >
                    Read Refund &amp; Return Policy
                  </Link>
                </div>
              )}
          </aside>
        </div>
      </div>
    </div>
  );
}
