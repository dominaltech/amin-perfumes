"use client";

import React, { useEffect, useState } from "react";
import { AminBrandLogo } from "@/components/store/AminBrandLogo";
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
    if (
      typeof navigator !== "undefined" &&
      /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|crawler|spider|headless/i.test(
        navigator.userAgent
      )
    ) {
      setVisible(false);
      return;
    }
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

          {/* Crest Medallion with Official AMIN Crown Emblem */}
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
          <g transform="translate(59, 89) scale(0.265)" fill="#F6E2A5">
            <g transform="translate(-255.85, 593.10)">
              <path d="M297.25 -589.10 L315.22 -576.71 L297.25 -564.32 L279.27 -576.71 Z" fillRule="evenodd" />
              <path d="M314.41 -554.02 C313.40 -554.52 305.85 -562.63 304.31 -564.25 L303.38 -565.19 L300.85 -563.45 C302.42 -561.48 309.99 -554.09 312.08 -551.59 C310.14 -549.55 308.61 -547.76 306.45 -545.65 C304.45 -543.68 302.79 -541.49 300.77 -539.49 L302.82 -537.23 C303.65 -537.82 305.57 -540.05 306.36 -540.89 L310.09 -544.62 C312.47 -547.15 314.93 -549.61 317.19 -552.23 C318.36 -553.59 319.35 -554.60 320.74 -555.93 C322.06 -557.21 323.06 -558.49 324.35 -559.78 C325.60 -561.05 326.61 -562.27 327.83 -563.56 L331.35 -567.21 C331.63 -554.48 331.42 -537.31 331.40 -524.09 L331.39 -506.99 C331.38 -505.75 333.15 -502.80 333.96 -501.55 C333.98 -501.52 334.22 -501.20 334.24 -501.17 C334.47 -500.90 334.36 -501.01 334.60 -500.80 L334.61 -575.31 C333.73 -574.73 323.88 -564.19 321.90 -562.11 L316.98 -556.67 C315.95 -555.68 315.30 -554.78 314.41 -554.02 Z M260.25 -500.82 L260.48 -501.07 C260.67 -501.30 260.57 -501.14 260.79 -501.46 C260.93 -501.66 261.05 -501.93 261.16 -502.12 C261.69 -503.07 263.32 -505.71 263.42 -506.36 L263.45 -567.13 C264.09 -566.80 276.34 -553.66 277.64 -552.19 C279.96 -549.56 282.32 -547.29 284.86 -544.69 L292.05 -537.27 L294.20 -539.45 C292.44 -541.33 290.52 -543.70 288.61 -545.42 L282.84 -551.52 L293.97 -563.22 L291.27 -565.08 C288.74 -562.59 281.43 -554.64 280.46 -553.91 C277.38 -557.09 273.50 -561.79 270.48 -564.60 C268.32 -566.62 265.33 -570.31 262.99 -572.65 C262.55 -573.10 262.20 -573.45 261.78 -573.92 C260.92 -574.86 261.03 -574.92 260.23 -575.26 Z" fillRule="evenodd" />
              <path d="M260.26 -485.45 C260.78 -485.99 262.94 -491.40 263.56 -492.67 C269.12 -504.00 269.98 -505.49 277.38 -515.67 C280.82 -520.40 285.83 -525.31 290.49 -528.65 C291.42 -529.32 296.15 -532.20 297.36 -532.27 C299.68 -532.40 307.68 -526.23 309.82 -523.96 C313.30 -520.26 313.75 -520.29 317.23 -515.82 C318.03 -514.79 318.76 -513.84 319.55 -512.75 C323.94 -506.77 327.96 -499.74 331.18 -492.74 L334.57 -485.43 C334.69 -487.24 334.63 -489.13 334.62 -490.95 C334.62 -493.28 334.97 -494.01 333.91 -495.79 C328.87 -504.31 327.91 -507.25 321.28 -516.23 C317.77 -520.98 317.18 -521.28 313.78 -524.90 C311.05 -527.81 308.39 -530.17 304.81 -532.48 C303.84 -533.11 298.60 -536.04 297.52 -536.09 C295.67 -536.16 289.20 -532.06 287.12 -530.47 C276.70 -522.54 266.87 -507.34 261.05 -495.91 C259.85 -493.56 260.27 -494.57 260.25 -491.16 C260.24 -489.30 260.16 -487.29 260.26 -485.45" fillRule="evenodd" />
              <path d="M297.33 -483.76 C299.36 -484.85 299.03 -486.41 299.03 -487.78 C299.03 -489.75 299.02 -491.72 299.03 -493.69 L299.03 -516.91 C299.02 -520.63 299.21 -524.88 298.99 -528.53 L295.89 -528.48 C295.62 -525.97 295.83 -494.21 295.82 -488.21 C295.79 -484.66 295.68 -485.10 297.33 -483.76" fillRule="evenodd" />
            </g>
          </g>
        </svg>
      </div>

      {/* Official AMIN Brand Lockup & Tagline */}
      <div className="relative z-10 mt-2 text-center">
        <AminBrandLogo
          variant="wordmark"
          className="mx-auto h-14 w-auto text-white"
          label={settings.shopName || "AMIN Perfumes"}
        />
        <p className="mt-2 max-w-xs text-[11px] font-medium tracking-wide text-[#E6DDD5]/85">
          {settings.tagline || "The Scent of Trust — Artisanal Indian Oud & Pure Attars"}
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

