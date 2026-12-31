"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  Lock,
  Phone,
  ShieldAlert,
  Sparkles,
  User,
  UserPlus,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { normalizeIndianPhoneInput } from "@/lib/format";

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
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(activeCustomer?.phone ?? "");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (urlMode === "register") setMode("REGISTER");
    else if (urlMode === "login") setMode("LOGIN");
  }, [urlMode]);

  const locked = mode === "LOGIN" && attempts >= 5;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;
    setErrorMsg(null);

    const cleanPhone = phone.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    const cleanPass = password.replace(/\D/g, "");
    if (!/^\d{6}$/.test(cleanPass)) {
      setErrorMsg("Please enter your 6-digit numeric password (0-9).");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "REGISTER") {
        const cleanName = name.trim();
        if (!cleanName) {
          setErrorMsg("Please enter your full name.");
          return;
        }
        await registerCustomerQuick(cleanName, cleanPhone, cleanPass);
        router.push(targetUrl);
        return;
      }

      const res = await loginCustomer(cleanPhone, cleanPass);
      if (!res.ok) {
        setAttempts((a) => a + 1);
        setErrorMsg(
          res.error ||
            "Invalid mobile number or 6-digit password. Please try again."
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
          Your 10-digit mobile number is your Unique ID. Set a 6-digit numeric
          password to access orders, saved addresses &amp; checkout.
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
          {mode === "LOGIN" && attempts > 0 && !errorMsg.toLowerCase().includes("locked")
            ? ` (${attempts}/5 attempts)`
            : ""}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {mode === "REGISTER" && (
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
              Full Name *
            </label>
            <div className="relative mt-1.5">
              <User className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
              <input
                type="text"
                required
                autoComplete="name"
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
            Mobile Number (10 Digits) *
          </label>
          <div className="relative mt-1.5">
            <Phone className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              value={phone}
              onChange={(e) =>
                setPhone(normalizeIndianPhoneInput(e.target.value, phone))
              }
              placeholder="10-digit mobile number"
              className="w-full border border-[#E8E2D7] py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#B88933]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-600">
            6-Digit Password *
          </label>
          <div className="relative mt-1.5">
            <Lock className="absolute left-3.5 top-3 h-4 w-4 text-[#B88933]" />
            <input
              type={showPass ? "text" : "password"}
              inputMode="numeric"
              autoComplete={mode === "LOGIN" ? "current-password" : "new-password"}
              required
              maxLength={6}
              value={password}
              onChange={(e) =>
                setPassword(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              placeholder="6 digits (e.g. 123456)"
              className="w-full border border-[#E8E2D7] py-2.5 pl-10 pr-10 text-sm tracking-widest outline-none focus:border-[#B88933]"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? "Hide password" : "Show password"}
              className="absolute right-3 top-2.5 p-0.5 text-neutral-400 hover:text-[#141414]"
            >
              {showPass ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className="mt-1 text-[11px] text-neutral-500">
            Use your 6-digit numeric password (numbers 0–9 only).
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
