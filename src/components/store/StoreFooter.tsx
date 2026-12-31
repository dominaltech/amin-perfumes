"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AminBrandLogo } from "@/components/store/AminBrandLogo";
import { useAppState } from "@/components/providers/AppStateProvider";

export function StoreFooter() {
  const { settings, showToast } = useAppState();
  const [email, setEmail] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const boutiqueEmail =
    !settings.email ||
    ["concierge@aminperfumes.in", "aminperfumesin@gmail.com"].includes(
      settings.email.trim().toLowerCase()
    )
      ? "support@aminperfumes.in"
      : settings.email;

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setSubscribing(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: clean }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message || "Could not subscribe");
      }
      showToast("Subscribed to AMiN Perfumes updates");
      setEmail("");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Subscription failed");
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <footer className="bg-[#2B1D16] text-[#E8DFD7]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand + Inline Newsletter */}
          <div className="sm:col-span-2 lg:col-span-1">
            <AminBrandLogo
              variant="full"
              className="h-16 w-auto text-white"
            />
            <p className="mt-2 text-[11px] text-neutral-400">
              Pure Oud, Concentrated Attars &amp; Fine EDPs.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email for exclusive drops"
                className="w-full rounded-l-[3px] border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-neutral-500 outline-none focus:border-[#8C705F]"
              />
              <button
                type="submit"
                disabled={subscribing}
                className="rounded-r-[3px] bg-[#654D3E] px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-[#4E3B2F] transition-colors disabled:opacity-60"
              >
                {subscribing ? "..." : "Join"}
              </button>
            </form>
          </div>

          {/* Shop */}
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C705F]">
              Shop
            </h4>
            <ul className="mt-3 space-y-1.5 text-xs text-neutral-400">
              <li>
                <Link href="/products?category=Oud" className="hover:text-white">
                  Oud Series
                </Link>
              </li>
              <li>
                <Link href="/products?category=Attar" className="hover:text-white">
                  Pure Attars
                </Link>
              </li>
              <li>
                <Link href="/products?category=Perfumes" className="hover:text-white">
                  Perfumes
                </Link>
              </li>
              <li>
                <Link href="/products?category=Gift+Sets" className="hover:text-white">
                  Gift Coffrets
                </Link>
              </li>
            </ul>
          </div>

          {/* Customer Care */}
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C705F]">
              Account
            </h4>
            <ul className="mt-3 space-y-1.5 text-xs text-neutral-400">
              <li>
                <Link href="/orders" className="hover:text-white">
                  My Orders
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Sign In / Create Account
                </Link>
              </li>
              <li>
                <Link href="/addresses" className="hover:text-white">
                  Addresses
                </Link>
              </li>
              <li>
                <Link
                  href="/refund-return-policy"
                  className="hover:text-white"
                >
                  Return Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Boutique */}
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8C705F]">
              Boutique
            </h4>
            <p className="mt-3 text-xs leading-relaxed text-neutral-400">
              {settings.address}
            </p>
            <p className="mt-1.5 text-xs text-neutral-400">
              <a href={`tel:${settings.phone || "+917020754990"}`} className="hover:text-white">
                {settings.phone || "+91 70207 54990"}
              </a>
            </p>
            <p className="mt-0.5 text-xs text-neutral-400">
              <a
                href={`mailto:${boutiqueEmail || "support@aminperfumes.in"}`}
                className="hover:text-white"
              >
                {boutiqueEmail}
              </a>
            </p>
            <p className="mt-0.5 text-xs text-neutral-400">
              <a
                href="https://www.instagram.com/aminperfumesin/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Instagram: @aminperfumesin
              </a>
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-5 text-[11px] text-neutral-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.shopName}
          </p>
          <p>Verified Secure Payment • UPI, Cards &amp; Netbanking</p>
        </div>
      </div>
    </footer>
  );
}
