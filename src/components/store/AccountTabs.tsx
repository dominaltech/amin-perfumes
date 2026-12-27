"use client";

import React from "react";
import Link from "next/link";
import { Home, MapPin, Package, User } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";

export function AccountTabs({
  active,
}: {
  active: "orders" | "profile" | "addresses";
}) {
  const { activeCustomer, logoutCustomer } = useAppState();

  return (
    <div className="border-b border-[#E8E2D7] bg-[#FAF8F4]">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 sm:flex-row sm:items-end sm:px-6 lg:px-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
            Personal Atelier Account
          </p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-[#141414]">
            {activeCustomer ? activeCustomer.name : "Guest Connoisseur"}
          </h1>
          {activeCustomer && (
            <p className="mt-1 text-xs text-neutral-500">
              +91 {activeCustomer.phone} • 6-Digit Password Protected
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 border border-[#E8E2D7] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#141414] hover:border-[#B88933]"
          >
            <Home className="h-3.5 w-3.5" /> Go to Home
          </Link>
          <Link
            href="/orders"
            className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase tracking-wider ${
              active === "orders"
                ? "border-[#141414] bg-[#141414] text-white"
                : "border-[#E8E2D7] bg-white text-[#141414] hover:border-[#B88933]"
            }`}
          >
            <Package className="h-3.5 w-3.5" /> My Orders
          </Link>
          <Link
            href="/profile"
            className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase tracking-wider ${
              active === "profile"
                ? "border-[#141414] bg-[#141414] text-white"
                : "border-[#E8E2D7] bg-white text-[#141414] hover:border-[#B88933]"
            }`}
          >
            <User className="h-3.5 w-3.5" /> Profile
          </Link>
          <Link
            href="/addresses"
            className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs font-semibold uppercase tracking-wider ${
              active === "addresses"
                ? "border-[#141414] bg-[#141414] text-white"
                : "border-[#E8E2D7] bg-white text-[#141414] hover:border-[#B88933]"
            }`}
          >
            <MapPin className="h-3.5 w-3.5" /> Addresses
          </Link>
          {activeCustomer ? (
            <button
              type="button"
              onClick={logoutCustomer}
              className="border border-[#E8E2D7] bg-white px-4 py-2 text-xs font-medium text-neutral-600 hover:border-red-400 hover:text-red-600"
            >
              Sign Out
            </button>
          ) : (
            <Link
              href="/login"
              className="bg-[#B88933] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
