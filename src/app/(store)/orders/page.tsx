"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Package } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";
import { formatDateIST, formatINR } from "@/lib/format";

export default function CustomerOrdersPage() {
  const { orders, activeCustomer } = useAppState();
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "DELIVERED" | "CANCELLED">("ALL");

  const customerOrders = activeCustomer
    ? orders.filter((o) => o.customerPhone === activeCustomer.phone || o.customerId === activeCustomer.id)
    : orders;

  const filtered = customerOrders.filter((o) => {
    if (filter === "ACTIVE")
      return !["DELIVERED", "CANCELLED"].includes(o.orderStatus);
    if (filter === "DELIVERED") return o.orderStatus === "DELIVERED";
    if (filter === "CANCELLED") return o.orderStatus === "CANCELLED";
    return true;
  });

  return (
    <div className="bg-white min-h-[70vh]">
      <AccountTabs active="orders" />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap gap-2">
          {(["ALL", "ACTIVE", "DELIVERED", "CANCELLED"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`border px-4 py-1.5 text-xs font-semibold uppercase tracking-wider ${
                filter === tab
                  ? "border-[#141414] bg-[#141414] text-white"
                  : "border-[#E8E2D7] bg-[#FAF8F4] text-neutral-600"
              }`}
            >
              {tab}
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
            {filtered.map((ord) => (
              <Link
                key={ord.id}
                href={`/orders/${ord.id}`}
                className="block border border-[#E8E2D7] p-5 transition-colors hover:border-[#B88933]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F4EFE6] pb-3">
                  <div>
                    <p className="text-sm font-bold text-[#141414]">
                      {ord.orderNo}
                    </p>
                    <p className="text-xs text-neutral-500">
                      Placed {formatDateIST(ord.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                        ord.orderStatus === "DELIVERED"
                          ? "bg-emerald-50 text-emerald-700"
                          : ord.orderStatus === "CANCELLED"
                          ? "bg-red-50 text-red-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {ord.orderStatus}
                    </span>
                    <span className="text-sm font-bold">{formatINR(ord.total)}</span>
                    <ChevronRight className="h-4 w-4 text-neutral-400" />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-4">
                  {ord.items.map((item) => (
                    <div key={item.variantId} className="flex items-center gap-3">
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
                          {item.mlSize} × {item.qty} • {formatINR(item.unitPrice)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
