import React from "react";
import { StoreHeader } from "@/components/store/StoreHeader";
import { CartDrawer } from "@/components/store/CartDrawer";
import { StoreFooter } from "@/components/store/StoreFooter";
import { PerfumeSprayPreloader } from "@/components/store/PerfumeSprayPreloader";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <PerfumeSprayPreloader />
      <StoreHeader />
      <CartDrawer />
      <main className="flex-1">{children}</main>
      <StoreFooter />
    </div>
  );
}
