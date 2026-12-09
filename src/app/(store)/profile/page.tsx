"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";
import { formatINR, formatShortDate } from "@/lib/format";

export default function ProfilePage() {
  const { activeCustomer, showToast } = useAppState();

  return (
    <div className="bg-white min-h-[70vh]">
      <AccountTabs active="profile" />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {!activeCustomer ? (
          <div className="border border-[#E8E2D7] bg-[#FAF8F4] p-10 text-center">
            <h2 className="font-serif text-2xl font-semibold">
              Sign in to view your profile
            </h2>
            <p className="mt-2 text-sm text-neutral-500">
              Use your registered mobile number and Date of Birth.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block bg-[#141414] px-7 py-3 text-xs font-semibold uppercase tracking-wider text-white"
            >
              Go to Login
            </Link>
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            <div className="border border-[#E8E2D7] p-6 space-y-4">
              <h2 className="font-serif text-2xl font-semibold">
                Connoisseur Profile
              </h2>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                    Full Name
                  </p>
                  <p className="font-semibold">{activeCustomer.name}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                    Mobile Number (Unique ID)
                  </p>
                  <p className="font-semibold">+91 {activeCustomer.phone}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                    DOB Security Key
                  </p>
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="h-4 w-4" /> Encrypted (bcrypt hash — never stored plain)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                    Member Since
                  </p>
                  <p className="font-medium">{formatShortDate(activeCustomer.joinedAt)}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => showToast("Profile preferences saved")}
                className="border border-[#141414] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider hover:bg-[#141414] hover:text-white"
              >
                Update Preferences
              </button>
            </div>

            <div className="border border-[#E8E2D7] bg-[#FAF8F4] p-6">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#B88933]">
                <Sparkles className="h-4 w-4" /> Unified Boutique &amp; Online History
              </div>
              <div className="mt-6 grid grid-cols-3 gap-4 text-center">
                <div className="bg-white p-4 border border-[#E8E2D7]">
                  <p className="font-serif text-3xl font-semibold">
                    {activeCustomer.onlineOrdersCount}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-neutral-500">
                    Online Orders
                  </p>
                </div>
                <div className="bg-white p-4 border border-[#E8E2D7]">
                  <p className="font-serif text-3xl font-semibold">
                    {activeCustomer.offlineBillsCount}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-neutral-500">
                    Boutique Visits
                  </p>
                </div>
                <div className="bg-white p-4 border border-[#E8E2D7]">
                  <p className="font-serif text-2xl font-semibold text-[#B88933]">
                    {formatINR(activeCustomer.totalSpend)}
                  </p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-neutral-500">
                    Lifetime Value
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
