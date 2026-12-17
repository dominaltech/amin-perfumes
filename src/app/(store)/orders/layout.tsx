import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "My Orders | AMIN Perfumes",
  robots: { index: false, follow: false },
};

export default function NoIndexLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

