"use client";

import React, { Suspense, useState } from "react";
import { Check, Pencil, Sparkles, X } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";
import { CustomerAuthCard } from "@/components/store/CustomerAuthCard";
import { formatINR, formatShortDate } from "@/lib/format";

export default function ProfilePage() {
  const { activeCustomer, updateCustomerName, showToast } = useAppState();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [savedDisplayName, setSavedDisplayName] = useState<string | null>(null);

  return (
    <div className="bg-white min-h-[70vh]">
      <AccountTabs active="profile" />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {!activeCustomer ? (
          <Suspense
            fallback={
              <div className="py-12 text-center text-xs text-neutral-500">
                Loading account setup...
              </div>
            }
          >
            <CustomerAuthCard defaultMode="REGISTER" redirectTo="/profile" />
          </Suspense>
        ) : (
          <div className="grid gap-8 md:grid-cols-2">
            <div className="border border-[#E8E2D7] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold">
                  Connoisseur Profile
                </h2>
                {!editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftName(
                        activeCustomer.name.toLowerCase() === "customer"
                          ? ""
                          : activeCustomer.name
                      );
                      setEditing(true);
                    }}
                    className="inline-flex items-center gap-1 rounded border border-[#E8E2D7] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#141414] hover:border-[#B88933]"
                  >
                    <Pencil className="h-3 w-3 text-[#B88933]" /> Edit
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="inline-flex items-center gap-1 text-[11px] text-neutral-500 hover:text-[#141414]"
                  >
                    <X className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                    Full Name
                  </p>
                  {editing ? (
                    <div className="mt-1 flex gap-2">
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder="Enter your name..."
                        className="w-full border border-[#E8E2D7] px-3 py-2 text-sm outline-none focus:border-[#B88933]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const trimmed = draftName.trim();
                          if (!trimmed) return;
                          try {
                            await updateCustomerName(trimmed);
                            const key = `amin_last_checkout_${activeCustomer.phone}`;
                            const prev = JSON.parse(
                              window.localStorage.getItem(key) || "{}"
                            );
                            window.localStorage.setItem(
                              key,
                              JSON.stringify({ ...prev, name: trimmed })
                            );
                            setSavedDisplayName(trimmed);
                            setEditing(false);
                          } catch (err) {
                            showToast(
                              err instanceof Error
                                ? err.message
                                : "Could not save profile name"
                            );
                          }
                        }}
                        className="inline-flex items-center gap-1 bg-[#141414] px-3 py-2 text-xs font-semibold uppercase text-[#D6B166]"
                      >
                        <Check className="h-3.5 w-3.5" /> Save
                      </button>
                    </div>
                  ) : (
                    <p className="font-semibold">
                      {savedDisplayName ??
                        (() => {
                          try {
                            const raw =
                              typeof window !== "undefined"
                                ? window.localStorage.getItem(
                                    `amin_last_checkout_${activeCustomer.phone}`
                                  )
                                : null;
                            const parsed = raw ? JSON.parse(raw) : null;
                            return parsed?.name || activeCustomer.name;
                          } catch {
                            return activeCustomer.name;
                          }
                        })()}
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-neutral-500">
                    Mobile Number (Unique ID)
                  </p>
                  <p className="font-semibold">+91 {activeCustomer.phone}</p>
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
                <div className="bg-white p-3 sm:p-4 border border-[#E8E2D7] min-w-0">
                  <p className="font-serif text-lg sm:text-2xl font-semibold text-[#B88933] whitespace-nowrap">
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
