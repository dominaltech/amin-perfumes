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
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "AMIN Perfumes Official Logo",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "AMIN Perfumes — Luxury Oud, Pure Attars & Fine Fragrances",
    description:
      "Discover AMIN Perfumes: Heritage Indian Dahn Al Oudh, concentrated attars, Eau de Parfums, Bakhoor, and luxury gift coffrets.",
    images: ["/icon-512.png"],
  },
  verification: {
    google: "v3NRMWieTCSOecmAo0-yeIAbNt5IFZQnh3umOMWEXNA",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: ["/icon-192.png"],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://aminperfumes.in/#organization",
      name: "AMIN Perfumes",
      url: "https://aminperfumes.in/",
      logo: {
        "@type": "ImageObject",
        url: "https://aminperfumes.in/icon-512.png",
        width: 512,
        height: 512,
      },
      image: "https://aminperfumes.in/icon-512.png",
      sameAs: ["https://www.instagram.com/aminperfumesin/"],
    },
    {
      "@type": "WebSite",
      "@id": "https://aminperfumes.in/#website",
      url: "https://aminperfumes.in/",
      name: "AMIN Perfumes",
      publisher: { "@id": "https://aminperfumes.in/#organization" },
    },
  ],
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(ORGANIZATION_SCHEMA),
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-white text-[#654D3E]">
        <AppStateProvider>{children}</AppStateProvider>
      </body>
    </html>
  );
}
