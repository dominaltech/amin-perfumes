"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Lock, Phone, ShieldAlert, Sparkles } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";

export default function CustomerLoginPage() {
  const router = useRouter();
  const { loginCustomer, activeCustomer } = useAppState();

  const [phone, setPhone] = useState(activeCustomer?.phone ?? "");
  const [dob, setDob] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const locked = attempts >= 5;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    const res = await loginCustomer(phone, dob);
    if (!res.ok) {
      setAttempts((a) => a + 1);
      setErrorMsg(
        res.error ||
          "Unable to sign in. Please check your phone number and date of birth."
      );
      return;
    }
    setErrorMsg(null);
    router.push("/orders");
  };

  return (
    <div className="bg-[#FAF8F4] py-14 px-4">
      <div className="mx-auto max-w-md border border-[#E8E2D7] bg-white p-8 shadow-sm">
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
            AMIN Connoisseur Access
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
            Sign In With Phone &amp; DOB
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">
            No complex passwords needed. Enter your registered mobile number and
            Date of Birth (verified securely against your hashed DOB).
          </p>
        </div>

        {locked && (
          <div className="mt-5 flex items-start gap-2.5 border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Temporarily locked for 15 minutes after 5 unsuccessful attempts.
              Please try again shortly.
            </span>
          </div>
        )}

        {errorMsg && !locked && (
          <div className="mt-5 border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            {errorMsg} ({attempts}/5 attempts)
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Registered Mobile Number
            </label>
            <div className="relative mt-1.5">
              <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9820112233"
                className="w-full border border-[#E8E2D7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B88933]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Date of Birth (DD/MM/YYYY)
            </label>
            <div className="relative mt-1.5">
              <Calendar className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full border border-[#E8E2D7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B88933]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={locked}
            className="btn-ajmal-dark w-full py-4 disabled:bg-neutral-300 disabled:border-neutral-300"
          >
            <Lock className="h-3.5 w-3.5" />
            Access My Orders &amp; Profile
          </button>
        </form>

        <div className="mt-6 border-t border-[#E8E2D7] pt-5 text-center">
          <p className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
            <Sparkles className="h-3.5 w-3.5 text-[#B88933]" />
            First-time customer? Your account is created automatically at checkout.
          </p>
        </div>
      </div>
    </div>
  );
}
