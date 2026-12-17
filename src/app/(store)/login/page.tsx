"use client";

import React, { Suspense } from "react";
import { CustomerAuthCard } from "@/components/store/CustomerAuthCard";

export default function CustomerLoginPage() {
  return (
    <div className="bg-[#FAF8F4] py-14 px-4">
      <Suspense fallback={<div className="py-12 text-center text-xs">Loading account...</div>}>
        <CustomerAuthCard defaultMode="LOGIN" redirectTo="/profile" />
      </Suspense>
    </div>
  );
}
