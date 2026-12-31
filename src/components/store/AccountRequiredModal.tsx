"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Lock, UserPlus, X } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";

export function AccountRequiredModal() {
  const router = useRouter();
  const pathname = usePathname();
  const { accountPromptOpen, setAccountPromptOpen } = useAppState();

  if (!accountPromptOpen) return null;

  const returnTarget =
    pathname && pathname.startsWith("/products/") ? pathname : "/checkout";
  const encodedNext = encodeURIComponent(returnTarget);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={() => setAccountPromptOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md border border-[#E6DDD5] bg-white p-7 text-center shadow-2xl"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setAccountPromptOpen(false)}
            aria-label="Close modal"
            className="p-1 text-neutral-400 hover:text-[#654D3E]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F8F5F2] text-[#654D3E]">
          <UserPlus className="h-6 w-6" />
        </div>

        <p className="mt-4 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#8C705F]">
          Account Required
        </p>
        <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[#141414]">
          Sign In or Create Account
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-neutral-600">
          Please sign in or create your AMiN Perfumes account with your mobile
          number and Date of Birth before placing your order.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              setAccountPromptOpen(false);
              router.push(`/login?next=${encodedNext}`);
            }}
            className="btn-ajmal-dark w-full py-3.5"
          >
            <Lock className="h-4 w-4" /> Sign In to Account
          </button>
          <button
            type="button"
            onClick={() => {
              setAccountPromptOpen(false);
              router.push(`/login?mode=register&next=${encodedNext}`);
            }}
            className="btn-ajmal-outline w-full py-3"
          >
            <UserPlus className="h-3.5 w-3.5" /> New here? Create Account
          </button>
        </div>
      </div>
    </div>
  );
}
