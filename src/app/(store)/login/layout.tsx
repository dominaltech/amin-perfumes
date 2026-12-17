import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Customer Sign In | AMIN Perfumes",
  robots: { index: false, follow: false },
};

export default function NoIndexLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

