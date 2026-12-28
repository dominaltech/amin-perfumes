"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Calendar,
  Lock,
  Phone,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";

export function CustomerAuthCard({
  defaultMode = "LOGIN",
  redirectTo = "/orders",
}: {
  defaultMode?: "LOGIN" | "REGISTER";
  redirectTo?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loginCustomer, registerCustomerQuick, activeCustomer } =
    useAppState();

  const urlMode = searchParams.get("mode")?.toLowerCase();
  const nextParam = searchParams.get("next");
  const initialMode: "LOGIN" | "REGISTER" =
    urlMode === "register"
      ? "REGISTER"
      : urlMode === "login"
      ? "LOGIN"
      : defaultMode;
  const targetUrl =
    nextParam && nextParam.startsWith("/") ? nextParam : redirectTo;

  const [mode, setMode] = useState<"LOGIN" | "REGISTER">(initialMode);
  const [phone, setPhone] = useState(activeCustomer?.phone ?? "");
  const [dob, setDob] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (urlMode === "register") setMode("REGISTER");
    else if (urlMode === "login") setMode("LOGIN");
  }, [urlMode]);

  const locked = mode === "LOGIN" && attempts >= 5;

  const toDobPassword = (isoDate: string): string => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
    if (!m) return "";
    const [, yyyy, mm, dd] = m;
    return `${dd}${mm}${yyyy.slice(-2)}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    setErrorMsg(null);

    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }
    const dobPassword = toDobPassword(dob);
    if (!/^\d{6}$/.test(dobPassword)) {
      setErrorMsg("Please enter or select a valid Date of Birth.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "REGISTER") {
        await registerCustomerQuick("Customer", cleanPhone, dobPassword);
        router.push(targetUrl);
        return;
      }

      const res = await loginCustomer(cleanPhone, dobPassword);
      if (!res.ok) {
        setAttempts((a) => a + 1);
        setErrorMsg(
          res.error ||
            "Invalid mobile number or Date of Birth. Please try again."
        );
        return;
      }
      router.push(targetUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not complete request"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md border border-[#E8E2D7] bg-white p-8 shadow-sm">
      <div className="text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#B88933]">
          AMiN Perfumes Account
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-[#141414]">
          {mode === "LOGIN"
            ? "Sign In With Phone"
            : "Create Your Account"}
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-neutral-500">
          Your 10-digit mobile number is your Unique ID. Enter your Date of
          Birth as your password to access orders &amp; checkout.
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
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
            Mobile Number (Unique ID) *
          </label>
          <div className="relative mt-1.5">
            <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
            <input
              type="tel"
              inputMode="numeric"
              required
              maxLength={10}
              value={phone}
              onChange={(e) =>
                setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
              }
              placeholder="10-digit mobile number"
              className="w-full border border-[#E8E2D7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B88933]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
            Date of Birth (Password) *
          </label>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            <select
              required
              aria-label="Birth Day"
              value={dob ? dob.split("-")[2] || "" : ""}
              onChange={(e) => {
                const parts = dob ? dob.split("-") : ["", "", ""];
                setDob(`${parts[0] || ""}-${parts[1] || ""}-${e.target.value}`);
              }}
              className="w-full border border-[#E8E2D7] bg-white px-2.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
            >
              <option value="">Day</option>
              {Array.from({ length: 31 }, (_, i) => {
                const d = String(i + 1).padStart(2, "0");
                return (
                  <option key={d} value={d}>
                    {i + 1}
                  </option>
                );
              })}
            </select>
            <select
              required
              aria-label="Birth Month"
              value={dob ? dob.split("-")[1] || "" : ""}
              onChange={(e) => {
                const parts = dob ? dob.split("-") : ["", "", ""];
                setDob(`${parts[0] || ""}-${e.target.value}-${parts[2] || ""}`);
              }}
              className="w-full border border-[#E8E2D7] bg-white px-2.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
            >
              <option value="">Month</option>
              {[
                "Jan",
                "Feb",
                "Mar",
                "Apr",
                "May",
                "Jun",
                "Jul",
                "Aug",
                "Sep",
                "Oct",
                "Nov",
                "Dec",
              ].map((m, idx) => {
                const val = String(idx + 1).padStart(2, "0");
                return (
                  <option key={val} value={val}>
                    {m}
                  </option>
                );
              })}
            </select>
            <select
              required
              aria-label="Birth Year"
              value={dob ? dob.split("-")[0] || "" : ""}
              onChange={(e) => {
                const parts = dob ? dob.split("-") : ["", "", ""];
                setDob(`${e.target.value}-${parts[1] || ""}-${parts[2] || ""}`);
              }}
              className="w-full border border-[#E8E2D7] bg-white px-2.5 py-2.5 text-sm outline-none focus:border-[#B88933]"
            >
              <option value="">Year</option>
              {Array.from({ length: 85 }, (_, i) => {
                const y = String(new Date().getFullYear() - i);
                return (
                  <option key={y} value={y}>
                    {y}
                  </option>
                );
              })}
            </select>
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">
            Select your Day, Month, and Year directly.
          </p>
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
              {submitting ? "Signing In..." : "Sign In to My Account"}
            </>
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-[#E8E2D7] pt-5 text-center">
        <p className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
          <Sparkles className="h-3.5 w-3.5 text-[#B88933]" />
          Account required before placing an order.
        </p>
      </div>
    </div>
  );
}

