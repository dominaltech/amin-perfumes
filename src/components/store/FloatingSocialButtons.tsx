"use client";

import React from "react";

const WHATSAPP_HREF =
  "https://wa.me/917020754990?text=Hello%2C%20I%20want%20to%20buy%20perfumes";
const INSTAGRAM_HREF = "https://www.instagram.com/aminperfumesin/";

export function FloatingSocialButtons() {
  return (
    <div
      data-testid="floating-social-buttons"
      className="no-print fixed bottom-5 right-4 z-40 flex flex-col items-center gap-3 sm:bottom-6 sm:right-6"
    >
      {/* WhatsApp Chat Button (Above Instagram) */}
      <a
        href={WHATSAPP_HREF}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        title="Chat on WhatsApp"
        className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_6px_20px_rgba(37,211,102,0.42)] ring-2 ring-white/85 transition-transform duration-200 hover:scale-105 hover:bg-[#1FB858] active:scale-95 sm:h-[52px] sm:w-[52px]"
      >
        <svg
          viewBox="0 0 32 32"
          className="h-7 w-7 fill-current"
          aria-hidden="true"
        >
          <path d="M16.01 3.2C9.04 3.2 3.38 8.86 3.38 15.83c0 2.48.72 4.89 2.08 6.96L4.1 27.8l5.15-1.35a12.56 12.56 0 0 0 6.76 1.96h.01c6.97 0 12.63-5.66 12.63-12.63S22.98 3.2 16.01 3.2Zm7.36 17.87c-.31.88-1.8 1.68-2.51 1.79-.64.1-1.46.14-2.36-.15-.54-.17-1.24-.4-2.13-.78-3.75-1.62-6.2-5.4-6.39-5.65-.19-.25-1.53-2.04-1.53-3.89s.97-2.76 1.31-3.13c.35-.38.75-.47 1-.47h.72c.23 0 .54-.09.84.64.31.75 1.06 2.59 1.15 2.78.09.19.16.41.03.66-.13.25-.19.41-.38.63-.19.22-.4.49-.56.66-.19.19-.38.39-.16.77.22.38.97 1.6 2.08 2.59 1.43 1.27 2.63 1.67 3.01 1.85.38.19.59.16.81-.09.22-.25.94-1.1 1.19-1.47.25-.38.5-.31.84-.19.34.13 2.19 1.03 2.57 1.22.38.19.63.28.72.44.09.16.09.91-.22 1.79Z" />
        </svg>
      </a>

      {/* Official Instagram Gradient Button */}
      <a
        href={INSTAGRAM_HREF}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Instagram @aminperfumesin"
        title="Instagram @aminperfumesin"
        style={{
          background:
            "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285AEB 90%)",
        }}
        className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-[0_6px_20px_rgba(214,36,159,0.38)] ring-2 ring-white/85 transition-transform duration-200 hover:scale-105 active:scale-95 sm:h-[52px] sm:w-[52px]"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-6 w-6"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="2.75"
            y="2.75"
            width="18.5"
            height="18.5"
            rx="5.25"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="12"
            cy="12"
            r="4.25"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle cx="17.4" cy="6.6" r="1.25" fill="currentColor" />
        </svg>
      </a>
    </div>
  );
}

