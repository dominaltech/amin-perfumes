import type { Metadata } from "next";
import "./globals.css";
import { AppStateProvider } from "@/components/providers/AppStateProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://aminperfumes.in"),
  title: "AMIN Perfumes — Luxury Oud, Pure Attars & Fine Fragrances",
  description:
    "Discover AMIN Perfumes: Heritage Indian Dahn Al Oudh, concentrated attars, Eau de Parfums, Bakhoor, and luxury gift coffrets.",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    url: "https://aminperfumes.in/",
    siteName: "AMIN Perfumes",
    title: "AMIN Perfumes — Luxury Oud, Pure Attars & Fine Fragrances",
    description:
      "Discover AMIN Perfumes: Heritage Indian Dahn Al Oudh, concentrated attars, Eau de Parfums, Bakhoor, and luxury gift coffrets.",
  },
  verification: {
    google: "v3NRMWieTCSOecmAo0-yeIAbNt5IFZQnh3umOMWEXNA",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-white text-[#654D3E]">
        <AppStateProvider>{children}</AppStateProvider>
      </body>
    </html>
  );
}
