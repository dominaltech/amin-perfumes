"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MapPin, Plus, Trash2 } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { AccountTabs } from "@/components/store/AccountTabs";

export default function AddressesPage() {
  const {
    activeCustomer,
    authLoading,
    addCustomerAddress,
    setDefaultAddress,
    deleteCustomerAddress,
  } = useAppState();

  const [showForm, setShowForm] = useState(false);
  const [label, setLabel] = useState<"Home" | "Office" | "Other">("Home");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [stateName, setStateName] = useState("Maharashtra");
  const [pincode, setPincode] = useState("");

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    await addCustomerAddress({
      label,
      recipientName: activeCustomer.name,
      phone: activeCustomer.phone,
      line1,
      city,
      state: stateName,
      pincode,
      isDefault: activeCustomer.addresses.length === 0,
    });
    setLine1("");
    setCity("");
    setPincode("");
    setShowForm(false);
  };

  return (
    <div className="bg-white min-h-[70vh]">
      <AccountTabs active="addresses" />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {!authLoading && !activeCustomer ? (
          <div className="border border-[#E8E2D7] bg-[#FAF8F4] py-16 text-center px-4">
            <MapPin className="mx-auto h-9 w-9 text-[#B88933]" />
            <p className="mt-3 font-serif text-2xl font-semibold">
              Sign in to manage Saved Addresses
            </p>
            <Link
              href="/login?next=/addresses"
              className="mt-5 inline-block bg-[#141414] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
            >
              Sign In / Create Account
            </Link>
          </div>
        ) : (
          <>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold">Saved Addresses</h2>
          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="inline-flex items-center gap-2 bg-[#141414] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#B88933]"
          >
            <Plus className="h-4 w-4" /> Add New Address
          </button>
        </div>

        {showForm && (
          <form
            onSubmit={handleAdd}
            className="mb-8 grid gap-4 border border-[#E8E2D7] bg-[#FAF8F4] p-6 sm:grid-cols-2"
          >
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider">
                Label
              </label>
              <select
                value={label}
                onChange={(e) =>
                  setLabel(e.target.value as "Home" | "Office" | "Other")
                }
                className="mt-1 w-full border border-[#E8E2D7] bg-white px-3 py-2 text-sm"
              >
                <option value="Home">Home</option>
                <option value="Office">Office</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider">
                Pincode *
              </label>
              <input
                required
                maxLength={6}
                inputMode="numeric"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="400001"
                className="mt-1 w-full border border-[#E8E2D7] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider">
                Street / Apartment *
              </label>
              <input
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="Building, flat, street"
                className="mt-1 w-full border border-[#E8E2D7] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider">
                City *
              </label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                className="mt-1 w-full border border-[#E8E2D7] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider">
                State *
              </label>
              <input
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="mt-1 w-full border border-[#E8E2D7] bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex gap-3">
              <button
                type="submit"
                className="bg-[#141414] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white"
              >
                Save Address
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="border border-[#E8E2D7] bg-white px-6 py-2.5 text-xs font-semibold uppercase tracking-wider"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          {(activeCustomer?.addresses ?? []).map((addr) => (
            <div
              key={addr.id}
              className={`border p-5 ${
                addr.isDefault
                  ? "border-[#B88933] bg-[#FAF8F4]"
                  : "border-[#E8E2D7]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B88933]">
                  <MapPin className="h-3.5 w-3.5" /> {addr.label}
                </span>
                {addr.isDefault && (
                  <span className="bg-[#141414] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#D6B166]">
                    Default
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm font-semibold">{addr.recipientName}</p>
              <p className="mt-1 text-xs text-neutral-600">
                {addr.line1}, {addr.city}, {addr.state} — {addr.pincode}
              </p>
              <p className="mt-1 text-xs text-neutral-500">Phone: {addr.phone}</p>
              <div className="mt-4 flex items-center gap-4 text-xs">
                {!addr.isDefault && (
                  <button
                    type="button"
                    onClick={() => setDefaultAddress(addr.id)}
                    className="font-semibold text-[#B88933] underline"
                  >
                    Set as Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteCustomerAddress(addr.id)}
                  className="inline-flex items-center gap-1 text-neutral-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
          </>
        )}
      </div>
    </div>
  );
}
