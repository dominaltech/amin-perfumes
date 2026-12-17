"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Lock,
  Phone,
  ShieldAlert,
  Sparkles,
  User,
  UserPlus,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";

export default function CustomerLoginPage() {
  const router = useRouter();
  const { loginCustomer, registerCustomerQuick, activeCustomer } =
    useAppState();

  const [mode, setMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(activeCustomer?.phone ?? "");
  const [dob, setDob] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const locked = mode === "LOGIN" && attempts >= 5;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      if (mode === "REGISTER") {
        if (!name.trim()) {
          setErrorMsg("Please enter your full name.");
          setSubmitting(false);
          return;
        }
        await registerCustomerQuick(name.trim(), phone, dob);
        router.push("/orders");
        return;
      }

      const res = await loginCustomer(phone, dob);
      if (!res.ok) {
        setAttempts((a) => a + 1);
        setErrorMsg(
          res.error ||
            "Unable to sign in. Please check your phone number and date of birth."
        );
        return;
      }
      router.push("/orders");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not complete request"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF8F4] py-14 px-4">
      <div className="mx-auto max-w-md border border-[#E8E2D7] bg-white p-8 shadow-sm">
        <div className="text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
            AMIN Perfumes Account
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
            {mode === "LOGIN"
              ? "Sign In With Phone & DOB"
              : "Create Your Account"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">
            Save shipping addresses, view live order history, and track deliveries
            using your mobile number &amp; Date of Birth.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 border border-[#E8E2D7] bg-[#FAF8F4] p-1 text-xs font-semibold uppercase tracking-wider">
          <button
            type="button"
            onClick={() => {
              setMode("LOGIN");
              setErrorMsg(null);
            }}
            className={`py-2 transition-colors ${
              mode === "LOGIN"
                ? "bg-[#141414] text-white"
                : "text-neutral-600 hover:text-[#141414]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("REGISTER");
              setErrorMsg(null);
            }}
            className={`py-2 transition-colors ${
              mode === "REGISTER"
                ? "bg-[#141414] text-white"
                : "text-neutral-600 hover:text-[#141414]"
            }`}
          >
            Create Account
          </button>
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
            {errorMsg}
            {mode === "LOGIN" ? ` (${attempts}/5 attempts)` : ""}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {mode === "REGISTER" && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
                Full Name
              </label>
              <div className="relative mt-1.5">
                <User className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Shaikh"
                  className="w-full border border-[#E8E2D7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B88933]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Mobile Number
            </label>
            <div className="relative mt-1.5">
              <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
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
            disabled={locked || submitting}
            className="btn-ajmal-dark w-full py-4 disabled:bg-neutral-300 disabled:border-neutral-300"
          >
            {mode === "REGISTER" ? (
              <>
                <UserPlus className="h-3.5 w-3.5" />
                {submitting ? "Creating Account..." : "Create Account & Continue"}
              </>
            ) : (
              <>
                <Lock className="h-3.5 w-3.5" />
                {submitting ? "Signing In..." : "Access My Orders & Profile"}
              </>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-[#E8E2D7] pt-5 text-center">
          <p className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
            <Sparkles className="h-3.5 w-3.5 text-[#B88933]" />
            First-time guests can also auto-register right during Checkout.
          </p>
        </div>
      </div>
    </div>
  );
}
