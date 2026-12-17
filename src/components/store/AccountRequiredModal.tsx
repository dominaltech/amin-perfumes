"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Lock, UserPlus, X } from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";

export function AccountRequiredModal() {
  const router = useRouter();
  const { accountPromptOpen, setAccountPromptOpen } = useAppState();

  if (!accountPromptOpen) return null;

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
          Create Account First
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-neutral-600">
          Please create your AMIN Perfumes account with your mobile number and a
          6-digit password before placing your order.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              setAccountPromptOpen(false);
              router.push("/profile?mode=register&next=/checkout");
            }}
            className="btn-ajmal-dark w-full py-3.5"
          >
            <UserPlus className="h-4 w-4" /> Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setAccountPromptOpen(false);
              router.push("/login?next=/checkout");
            }}
            className="btn-ajmal-outline w-full py-3"
          >
            <Lock className="h-3.5 w-3.5" /> Already have an account? Sign In
          </button>
        </div>
      </div>
    </div>
  );
}

