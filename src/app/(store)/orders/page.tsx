"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronRight, Package, RefreshCw } from "lucide-react";
import { storeFetch } from "@/lib/api";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";
import { OrderItemReviewBox } from "@/components/store/OrderItemReviewBox";
import { formatDateIST, formatINR } from "@/lib/format";
import { ProductReview } from "@/lib/types";

export default function CustomerOrdersPage() {
  const { orders, activeCustomer } = useAppState();
  const [filter, setFilter] = useState<
    "ALL" | "ACTIVE" | "INCOMPLETE" | "DELIVERED" | "CANCELLED"
  >("ALL");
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

  const customerOrders = activeCustomer
    ? orders.filter(
        (o) =>
          o.customerPhone === activeCustomer.phone ||
          o.customerId === activeCustomer.id
      )
    : orders;

  const filtered = customerOrders.filter((o) => {
    if (filter === "INCOMPLETE") return Boolean(o.isIncompleteAttempt);
    if (filter === "ACTIVE")
      return (
        !o.isIncompleteAttempt &&
        !["DELIVERED", "CANCELLED"].includes(o.orderStatus)
      );
    if (filter === "DELIVERED")
      return !o.isIncompleteAttempt && o.orderStatus === "DELIVERED";
    if (filter === "CANCELLED")
      return !o.isIncompleteAttempt && o.orderStatus === "CANCELLED";
    return true;
  });

  return (
    <div className="bg-white min-h-[70vh]">
      <AccountTabs active="orders" />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap gap-2">
          {(
            [
              { id: "ALL", label: "All" },
              { id: "ACTIVE", label: "Active" },
              { id: "INCOMPLETE", label: "Incomplete / Failed" },
              { id: "DELIVERED", label: "Delivered" },
              { id: "CANCELLED", label: "Cancelled" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`border px-4 py-1.5 text-xs font-semibold uppercase tracking-wider ${
                filter === tab.id
                  ? "border-[#141414] bg-[#141414] text-white"
                  : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!activeCustomer ? (
          <div className="border border-[#E8E2D7] bg-[#FAF8F4] py-16 text-center px-4">
            <Package className="mx-auto h-9 w-9 text-[#B88933]" />
            <p className="mt-3 font-serif text-2xl font-semibold">
              Sign in to view your Order History
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Use your mobile number (Unique ID) and 6-digit password or create a
              new account.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block bg-[#141414] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-[#E8E2D7] bg-[#FAF8F4] py-16 text-center">
            <Package className="mx-auto h-9 w-9 text-[#B88933]" />
            <p className="mt-3 font-serif text-2xl font-semibold">
              No orders in this view
            </p>
            <Link
              href="/products"
              className="mt-5 inline-block bg-[#141414] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
            >
              Explore Perfumes
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((ord) => {
              const isIncomplete = Boolean(ord.isIncompleteAttempt);
              return (
                <div
                  key={ord.id}
                  className={`border p-5 transition-colors ${
                    isIncomplete
                      ? "border-amber-300 bg-amber-50/35"
                      : "border-[#E8E2D7] hover:border-[#B88933]"
                  }`}
                >
                  <Link href={`/orders/${ord.id}`} className="block">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4EFE6] pb-3">
                      <div>
                        <p className="text-sm font-bold text-[#141414]">
                          {ord.orderNo}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {isIncomplete ? "Attempted" : "Placed"}{" "}
                          {formatDateIST(ord.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                            isIncomplete
                              ? ord.attemptStatus === "FAILED"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-800"
                              : ord.orderStatus === "DELIVERED"
                              ? "bg-emerald-50 text-emerald-700"
                              : ord.orderStatus === "CANCELLED"
                              ? "bg-red-50 text-red-700"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {isIncomplete
                            ? ord.attemptStatus === "FAILED"
                              ? "Order Not Complete • Payment Failed"
                              : "Order Not Complete"
                            : ord.orderStatus}
                        </span>
                        <span className="text-sm font-bold">
                          {formatINR(ord.total)}
                        </span>
                        <ChevronRight className="h-4 w-4 text-neutral-400" />
                      </div>
                    </div>

                    {isIncomplete && ord.failureReason && (
                      <div className="mt-3 flex items-center gap-2 text-xs text-amber-900">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                        <span>{ord.failureReason}</span>
                      </div>
                    )}

                    <div className="mt-4 flex flex-wrap gap-4">
                      {ord.items.map((item) => (
                        <div
                          key={item.variantId}
                          className="flex items-center gap-3"
                        >
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.productName}
                              className="h-12 w-12 rounded border border-[#E8E2D7] object-cover bg-[#F7F4EE]"
                            />
                          ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded border border-[#E8E2D7] bg-[#F7F4EE] text-neutral-400">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                          <div className="text-xs">
                            <p className="font-semibold text-[#141414]">
                              {item.productName}
                            </p>
                            <p className="text-neutral-500">
                              {item.mlSize} × {item.qty} •{" "}
                              {formatINR(item.unitPrice)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Link>

                  {isIncomplete && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-3">
                      <p className="text-[11px] text-neutral-600">
                        Payment was not completed for this order.
                      </p>
                      <Link
                        href="/checkout"
                        className="inline-flex items-center gap-1.5 bg-[#141414] px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#654D3E]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Retry Payment
                      </Link>
                    </div>
                  )}

                  {!isIncomplete && ord.orderStatus !== "CANCELLED" && (
                    <OrderItemReviewBox
                      orderId={ord.id}
                      orderNo={ord.orderNo}
                      defaultName={
                        activeCustomer?.name || ord.customerName || ""
                      }
                      items={ord.items}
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
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
