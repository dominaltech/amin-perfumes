"use client";

import React, { useEffect, useState } from "react";
import { syncStoreMediaCache } from "@/lib/media-cache";
import { useAppState } from "@/components/providers/AppStateProvider";

const MIST_PARTICLES: Array<{
  mx: string;
  my: string;
  ms: number;
  delay: string;
  size: string;
}> = [
  { mx: "34px", my: "-8px", ms: 1.4, delay: "0.28s", size: "h-1.5 w-1.5" },
  { mx: "52px", my: "-22px", ms: 1.7, delay: "0.31s", size: "h-1 w-1" },
  { mx: "68px", my: "-34px", ms: 2.0, delay: "0.35s", size: "h-1.5 w-1.5" },
  { mx: "86px", my: "-18px", ms: 1.8, delay: "0.38s", size: "h-1 w-1" },
  { mx: "94px", my: "2px", ms: 1.5, delay: "0.40s", size: "h-1.5 w-1.5" },
  { mx: "62px", my: "-4px", ms: 1.6, delay: "0.32s", size: "h-2 w-2" },
  { mx: "78px", my: "-44px", ms: 1.9, delay: "0.36s", size: "h-1 w-1" },
  { mx: "105px", my: "-28px", ms: 2.1, delay: "0.42s", size: "h-1 w-1" },
  { mx: "46px", my: "-28px", ms: 1.3, delay: "0.29s", size: "h-1 w-1" },
  { mx: "72px", my: "14px", ms: 1.5, delay: "0.37s", size: "h-1 w-1" },
  { mx: "112px", my: "-8px", ms: 1.8, delay: "0.44s", size: "h-1.5 w-1.5" },
  { mx: "58px", my: "10px", ms: 1.4, delay: "0.34s", size: "h-1 w-1" },
  { mx: "92px", my: "-38px", ms: 1.7, delay: "0.41s", size: "h-1.5 w-1.5" },
  { mx: "40px", my: "4px", ms: 1.2, delay: "0.30s", size: "h-1 w-1" },
  { mx: "102px", my: "12px", ms: 1.6, delay: "0.45s", size: "h-1 w-1" },
  { mx: "84px", my: "-6px", ms: 1.9, delay: "0.39s", size: "h-2 w-2" },
];

export function PerfumeSprayPreloader() {
  const { settings, refreshStore } = useAppState();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const [progress, setProgress] = useState(12);
  const [cachedLabel, setCachedLabel] = useState(
    "Preparing Signature Collection..."
  );

  useEffect(() => {
    let active = true;
    const startTime = Date.now();

    const finishSplash = (minDurationMs: number) => {
      if (!active) return;
      const elapsed = Date.now() - startTime;
      const waitMs = Math.max(0, minDurationMs - elapsed);
      setTimeout(() => {
        if (!active) return;
        setProgress(100);
        setFading(true);
        setTimeout(() => {
          if (active) setVisible(false);
        }, 460);
      }, waitMs);
    };

    const safetyTimer = setTimeout(() => {
      finishSplash(0);
    }, 2800);

    void syncStoreMediaCache({
      onProgress: (pct) => {
        if (active) setProgress((prev) => Math.max(prev, pct));
      },
      onCatalogChanged: () => {
        void refreshStore();
      },
    }).then(({ isFirstVisit, updated }) => {
      if (!active) return;
      if (!isFirstVisit && !updated) {
        setCachedLabel("Loaded Instantly from Browser Vault");
        finishSplash(750);
      } else {
        setCachedLabel(
          updated
            ? "Syncing Latest Storefront Imagery..."
            : "Caching Ultra-HD Collection..."
        );
        finishSplash(1350);
      }
    });

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncStoreMediaCache({
          onCatalogChanged: () => {
            void refreshStore();
          },
        });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      clearTimeout(safetyTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshStore]);

  if (!visible) return null;

  return (
    <div
      aria-hidden={fading}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#1B120D] via-[#2B1D16] to-[#120B08] px-6 text-white transition-all duration-500 ease-out ${
        fading ? "pointer-events-none scale-[1.03] opacity-0" : "opacity-100"
      }`}
    >
      {/* Ambient radial gold glow */}
      <div className="pointer-events-none absolute h-80 w-80 rounded-full bg-[#D4AF37]/10 blur-3xl" />

      {/* Perfume Bottle + Atomized Spray Mist Animation */}
      <div className="relative flex h-44 w-64 items-center justify-center">
        {/* Soft Mist Plume */}
        <div
          className="animate-mist-plume pointer-events-none absolute left-[118px] top-[34px] h-16 w-28 rounded-full bg-gradient-to-r from-[#F6E2A5]/45 via-[#D4AF37]/20 to-transparent blur-md"
          style={{ animationDelay: "0.26s" }}
        />

        {/* Fine Golden Mist Droplets */}
        <div className="pointer-events-none absolute left-[116px] top-[42px]">
          {MIST_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className={`animate-mist-particle absolute rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#FFF6D6] shadow-[0_0_8px_rgba(212,175,55,0.85)] ${p.size}`}
              style={
                {
                  "--mx": p.mx,
                  "--my": p.my,
                  "--ms": p.ms,
                  animationDelay: p.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Luxury Crystal Flacon SVG */}
        <svg
          viewBox="0 0 140 170"
          className="relative z-10 -ml-10 h-40 w-32 drop-shadow-[0_14px_26px_rgba(0,0,0,0.65)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="goldCollar" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF0B8" />
              <stop offset="50%" stopColor="#D4AF37" />
              <stop offset="100%" stopColor="#8A661C" />
            </linearGradient>
            <linearGradient id="oudJuice" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E4B856" stopOpacity="0.95" />
              <stop offset="65%" stopColor="#9E6224" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#4A2711" stopOpacity="0.98" />
            </linearGradient>
          </defs>

          {/* Animated Atomizer Nozzle Cap */}
          <g className="animate-nozzle-press">
            <rect
              x="57"
              y="18"
              width="26"
              height="18"
              rx="3"
              fill="url(#goldCollar)"
            />
            {/* Spray orifice pointing right */}
            <circle cx="80" cy="25" r="2.2" fill="#1B120D" />
            <circle cx="80" cy="25" r="1" fill="#FFF2C2" />
          </g>

          {/* Brushed Gold Collar Neck */}
          <rect
            x="52"
            y="36"
            width="36"
            height="12"
            rx="2"
            fill="url(#goldCollar)"
          />
          <rect x="61" y="48" width="18" height="7" fill="#5A4235" />

          {/* Faceted Crystal Flacon Body */}
          <path
            d="M34 62 C34 57 38 55 44 55 H96 C102 55 106 57 106 62 L112 138 C112 146 106 152 98 152 H42 C34 152 28 146 28 138 L34 62 Z"
            fill="#241610"
            stroke="url(#goldCollar)"
            strokeWidth="2"
          />

          {/* Amber Oud Perfume Liquid */}
          <path
            d="M38 76 H102 L106 135 C106 141 102 145 96 145 H44 C38 145 34 141 34 135 L38 76 Z"
            fill="url(#oudJuice)"
          />

          {/* Facet Shine */}
          <path
            d="M42 64 L39 138"
            stroke="white"
            strokeOpacity="0.35"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Crest Medallion */}
          <rect
            x="49"
            y="84"
            width="42"
            height="42"
            rx="2"
            fill="#1A110C"
            stroke="url(#goldCollar)"
            strokeWidth="1.2"
          />
          <text
            x="70"
            y="112"
            textAnchor="middle"
            fill="#F6E2A5"
            fontSize="22"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            A
          </text>
        </svg>
      </div>

      {/* Shop Branding & Tagline */}
      <div className="relative z-10 mt-2 text-center">
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-[0.34em] text-white">
          {(settings.shopName || "AMIN Perfumes").split(" ")[0] || "AMIN"}
        </h1>
        <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.48em] text-[#D4AF37]">
          PERFUMES
        </p>
        <p className="mt-3 max-w-xs text-[11px] font-medium tracking-wide text-[#E6DDD5]/85">
          {settings.tagline || "Artisanal Indian Oud, Pure Attars & Fine Fragrances"}
        </p>
      </div>

      {/* Slim Gold Progress Bar */}
      <div className="relative z-10 mt-7 w-56">
        <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full bg-gradient-to-r from-[#C5A059] via-[#FFF0B8] to-[#D4AF37] transition-all duration-300"
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
        <p className="mt-2.5 text-center text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#C4B3A6]">
          {cachedLabel}
        </p>
      </div>
    </div>
  );
}

