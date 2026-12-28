"use client";

import React, { useEffect, useRef, useState } from "react";
import { AminBrandLogo } from "@/components/store/AminBrandLogo";
import { syncStoreMediaCache } from "@/lib/media-cache";
import { useAppState } from "@/components/providers/AppStateProvider";

interface MistParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  drag: number;
  isVapor: boolean;
  tint: string;
}

export function PerfumeSprayPreloader() {
  const { settings, refreshStore } = useAppState();
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [nozzleDepressed, setNozzleDepressed] = useState(false);
  const [progress, setProgress] = useState(14);
  const [statusLabel, setStatusLabel] = useState("Loading Collection...");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<MistParticle[]>([]);
  const speedScaleRef = useRef(1);
  const plumeAlphaRef = useRef(0);

  // Trigger a physically simulated conical mist burst from the atomizer orifice
  const triggerSprayBurst = (heavy = true) => {
    setNozzleDepressed(true);
    window.setTimeout(() => setNozzleDepressed(false), 180);
    plumeAlphaRef.current = 0.72;

    const particles = particlesRef.current;
    // 5x denser, ultra-tiny atomizer mist sprinkle droplets
    const count = heavy ? 875 : 475;
    // Nozzle tip origin in canvas coords (320 x 210 logical)
    const originX = 112;
    const originY = 58;

    const tints = [
      "rgba(255, 250, 236,", // luminous pearl white-gold
      "rgba(232, 198, 122,", // fine champagne mist
      "rgba(212, 175, 92,", // warm amber essence
      "rgba(255, 255, 255,", // pure crystal sprinkle
    ];

    // Delicate soft vapor mist plumes behind micro-droplets
    for (let i = 0; i < 36; i += 1) {
      const spreadAngle = (-14 + (Math.random() - 0.5) * 34) * (Math.PI / 180);
      const speed = 2.4 + Math.random() * 4.2;
      particles.push({
        x: originX + Math.random() * 4,
        y: originY + (Math.random() - 0.5) * 3,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - Math.random() * 0.55,
        size: 6 + Math.random() * 10,
        alpha: 0.14 + Math.random() * 0.12,
        decay: 0.0085 + Math.random() * 0.007,
        drag: 0.948,
        isVapor: true,
        tint: i % 2 === 0 ? tints[0] : tints[1],
      });
    }

    // Ultra-tiny fine sprinkle micro-droplets (5x density)
    for (let i = 0; i < count; i += 1) {
      const spreadAngle = (-12 + (Math.random() - 0.5) * 46) * (Math.PI / 180);
      const speed = 2.4 + Math.random() * 8.8;
      particles.push({
        x: originX + Math.random() * 5,
        y: originY + (Math.random() - 0.5) * 2.5,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed,
        size: 0.3 + Math.random() * 0.85,
        alpha: 0.5 + Math.random() * 0.45,
        decay: 0.0075 + Math.random() * 0.011,
        drag: 0.925 + Math.random() * 0.032,
        isVapor: false,
        tint: tints[i % tints.length],
      });
    }
  };

  // Track whether background caching finished yet so repeat spray fires only if still loading
  const assetsReadyRef = useRef(false);

  // High-FPS retina canvas renderer for realistic atomized perfume spray
  useEffect(() => {
    if (!visible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 320;
    const height = 210;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Spray directly the moment the website opens
    triggerSprayBurst(true);

    // If assets aren't finished loading by ~1.45s, fire a second spray (and again if still loading)
    const repeatInterval = window.setInterval(() => {
      if (!assetsReadyRef.current && !fading) {
        triggerSprayBurst(true);
      }
    }, 1450);

    let rafId = 0;
    const renderFrame = () => {
      ctx.clearRect(0, 0, width, height);
      const scale = speedScaleRef.current;

      // Translucent nozzle cone flash right at ejection
      if (plumeAlphaRef.current > 0.01) {
        const grad = ctx.createLinearGradient(110, 58, 255, 20);
        grad.addColorStop(0, `rgba(255, 252, 240, ${plumeAlphaRef.current * 0.7})`);
        grad.addColorStop(0.45, `rgba(225, 189, 114, ${plumeAlphaRef.current * 0.25})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(110, 58);
        ctx.lineTo(260, 6);
        ctx.lineTo(255, 98);
        ctx.closePath();
        ctx.fill();
        plumeAlphaRef.current *= 0.88;
      }

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.x += p.vx * scale;
        p.y += p.vy * scale;
        p.vx *= Math.pow(p.drag, scale);
        p.vy *= Math.pow(p.drag, scale);
        // Gentle buoyant upward curl as mist suspends
        p.vy -= (p.isVapor ? 0.025 : 0.012) * scale;
        if (p.isVapor) {
          p.size += 0.35 * scale;
        }
        p.alpha -= p.decay * scale;

        if (p.alpha <= 0.015) {
          list.splice(i, 1);
          continue;
        }

        if (p.isVapor) {
          const rad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          rad.addColorStop(0, `${p.tint}${(p.alpha * 0.65).toFixed(3)})`);
          rad.addColorStop(0.55, `${p.tint}${(p.alpha * 0.24).toFixed(3)})`);
          rad.addColorStop(1, `${p.tint}0)`);
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `${p.tint}${Math.min(1, p.alpha).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.clearInterval(repeatInterval);
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Background preloading coordinator with minimum 1.5s first spray window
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
    const FIRST_SPRAY_MIN_MS = 1500;

    const finishSplash = (minWaitMs: number, fastExit: boolean) => {
      if (!active) return;
      assetsReadyRef.current = true;
      const elapsed = Date.now() - startTime;
      const delay = Math.max(0, minWaitMs - elapsed);
      window.setTimeout(() => {
        if (!active) return;
        if (fastExit) setFastMode(true);
        setProgress(100);
        setFading(true);
        window.setTimeout(() => {
          if (active) setVisible(false);
        }, fastExit ? 300 : 420);
      }, delay);
    };

    // Generous ceiling so HD video & front-page assets finish buffering cleanly while spraying
    const safetyTimer = window.setTimeout(() => {
      finishSplash(FIRST_SPRAY_MIN_MS, true);
    }, 12000);

    void syncStoreMediaCache({
      onProgress: (pct) => {
        if (active) {
          setProgress((prev) => Math.max(prev, pct));
          if (pct < 100) {
            setStatusLabel(`Loading... ${Math.max(14, pct)}%`);
          }
        }
      },
      onCatalogChanged: () => {
        void refreshStore(true);
      },
    }).then(({ isFirstVisit, updated, durationMs }) => {
      if (!active) return;
      const loadedFast = durationMs < 900 || (!isFirstVisit && !updated);
      setStatusLabel(
        loadedFast
          ? "Ready"
          : updated
          ? "Collection Updated"
          : "Ready to Explore"
      );
      // Wait for at least one full ~1.5s spray AND finish only after video & media have finished loading
      finishSplash(loadedFast ? FIRST_SPRAY_MIN_MS : 2100, loadedFast);
    });

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncStoreMediaCache({
          onCatalogChanged: () => {
            void refreshStore(true);
          },
        });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshStore]);

  if (!visible) return null;

  return (
    <div
      data-testid="perfume-preloader"
      aria-hidden={fading}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#FAF6EF_54%,#F1E8DA_100%)] px-6 text-[#2B1D16] transition-all ${
        fastMode ? "duration-300" : "duration-500"
      } ease-out ${
        fading ? "pointer-events-none scale-[1.02] opacity-0" : "opacity-100"
      }`}
    >
      {/* Subtle Light Studio Aura */}
      <div className="pointer-events-none absolute h-96 w-96 rounded-full bg-[#D8B467]/15 blur-3xl" />

      {/* Crystal Architectural Flacon + Real-Time Canvas Atomizer Mist */}
      <div className="relative flex h-56 w-80 items-center justify-center">
        {/* Realistic Conical Mist Canvas */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          style={{ width: 320, height: 210 }}
        />

        {/* Architectural Light Crystal Perfume Bottle */}
        <svg
          viewBox="0 0 180 220"
          className="relative z-10 -ml-14 h-52 w-44 drop-shadow-[0_18px_30px_rgba(101,77,62,0.16)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Satin Champagne Gold Collar & Actuator */}
            <linearGradient id="champagneGold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF7DA" />
              <stop offset="35%" stopColor="#E4C16D" />
              <stop offset="72%" stopColor="#C19442" />
              <stop offset="100%" stopColor="#8E6723" />
            </linearGradient>
            {/* Clear Crystalline Glass Wall */}
            <linearGradient id="crystalShell" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
              <stop offset="50%" stopColor="#FBF8F3" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#EAE0D0" stopOpacity="0.94" />
            </linearGradient>
            {/* Luminous Golden Extrait Juice */}
            <linearGradient id="goldenElixir" x1="0" y1="0" x2="0.15" y2="1">
              <stop offset="0%" stopColor="#FCE7A7" stopOpacity="0.92" />
              <stop offset="45%" stopColor="#E2B252" stopOpacity="0.94" />
              <stop offset="100%" stopColor="#BA7F25" stopOpacity="0.96" />
            </linearGradient>
            {/* Thick Crystal Base Refraction */}
            <linearGradient id="crystalBase" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#E4DACB" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.98" />
              <stop offset="100%" stopColor="#DFD3C1" stopOpacity="0.92" />
            </linearGradient>
          </defs>

          {/* Soft Studio Contact Shadow */}
          <ellipse cx="90" cy="202" rx="52" ry="6" fill="#B9A68E" fillOpacity="0.28" />

          {/* Animated Precision Atomizer Actuator Head */}
          <g
            className="transition-transform duration-150 ease-out"
            style={{ transform: nozzleDepressed ? "translateY(3.5px)" : "translateY(0px)" }}
          >
            {/* Top Satin Bevel */}
            <rect x="74" y="24" width="32" height="22" rx="3.5" fill="url(#champagneGold)" />
            <path d="M77 27 H103" stroke="#FFFBEB" strokeOpacity="0.85" strokeWidth="1.2" />
            {/* Metallic Orifice Pointing Right */}
            <circle cx="102" cy="34" r="3" fill="#4A3423" />
            <circle cx="102" cy="34" r="1.4" fill="#FFF2C6" />
          </g>

          {/* Fluted Collar Neck */}
          <rect x="69" y="46" width="42" height="12" rx="2.5" fill="url(#champagneGold)" />
          <line x1="76" y1="47" x2="76" y2="57" stroke="#FFF8DE" strokeOpacity="0.55" />
          <line x1="84" y1="47" x2="84" y2="57" stroke="#FFF8DE" strokeOpacity="0.55" />
          <line x1="96" y1="47" x2="96" y2="57" stroke="#9A712A" strokeOpacity="0.4" />
          <rect x="79" y="58" width="22" height="8" rx="1" fill="#F2ECE2" stroke="#D7C8B2" strokeWidth="0.9" />

          {/* Outer Beveled Crystal Flacon */}
          <path
            d="M42 74 C42 68 47 65 54 65 H126 C133 65 138 68 138 74 L145 178 C145 189 137 196 126 196 H54 C43 196 35 189 35 178 L42 74 Z"
            fill="url(#crystalShell)"
            stroke="#D6C6AF"
            strokeWidth="1.8"
          />

          {/* Inner Heavy Crystal Cavity Wall */}
          <path
            d="M49 82 H131 L136 169 C136 175 131 179 125 179 H55 C49 179 44 175 44 169 L49 82 Z"
            fill="#FAF7F1"
            stroke="#E7DCCB"
            strokeWidth="1"
          />

          {/* Submerged Golden Perfume Liquid */}
          <path
            d="M48 99 Q90 95 132 99 L136 168 C136 174 131 178 125 178 H55 C49 178 44 174 44 168 L48 99 Z"
            fill="url(#goldenElixir)"
          />
          {/* Meniscus Highlight */}
          <path
            d="M49 99 Q90 95 131 99"
            stroke="#FFFDF4"
            strokeOpacity="0.85"
            strokeWidth="1.5"
          />

          {/* Translucent Submerged Atomizer Tube */}
          <path
            d="M90 66 L90 120 Q90 165 61 174"
            stroke="#FFFFFF"
            strokeOpacity="0.65"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Thick Crystal Base Plinth Reflection */}
          <path
            d="M45 179 H135 L134 190 C134 193 130 194 125 194 H55 C50 194 46 193 46 190 L45 179 Z"
            fill="url(#crystalBase)"
          />

          {/* Specular Crystal Facet Streaks */}
          <path d="M51 74 L46 174" stroke="#FFFFFF" strokeOpacity="0.92" strokeWidth="3" strokeLinecap="round" />
          <path d="M57 74 L53 166" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M129 74 L134 174" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" />

          {/* Clean Cream & Champagne Gold Atelier Plaque */}
          <rect
            x="64"
            y="108"
            width="52"
            height="54"
            rx="2.5"
            fill="#FFFDF9"
            stroke="url(#champagneGold)"
            strokeWidth="1.35"
          />
          <rect
            x="67.5"
            y="111.5"
            width="45"
            height="47"
            rx="1.5"
            fill="none"
            stroke="#E7D8BE"
            strokeWidth="0.7"
          />

          {/* Engraved AMiN Crest Mark inside Plaque */}
          <g transform="translate(77, 117) scale(0.305)" fill="#2B1D16">
            <g transform="translate(-255.85, 593.10)">
              <path d="M297.25 -589.10 L315.22 -576.71 L297.25 -564.32 L279.27 -576.71 Z" fillRule="evenodd" />
              <path d="M314.41 -554.02 C313.40 -554.52 305.85 -562.63 304.31 -564.25 L303.38 -565.19 L300.85 -563.45 C302.42 -561.48 309.99 -554.09 312.08 -551.59 C310.14 -549.55 308.61 -547.76 306.45 -545.65 C304.45 -543.68 302.79 -541.49 300.77 -539.49 L302.82 -537.23 C303.65 -537.82 305.57 -540.05 306.36 -540.89 L310.09 -544.62 C312.47 -547.15 314.93 -549.61 317.19 -552.23 C318.36 -553.59 319.35 -554.60 320.74 -555.93 C322.06 -557.21 323.06 -558.49 324.35 -559.78 C325.60 -561.05 326.61 -562.27 327.83 -563.56 L331.35 -567.21 C331.63 -554.48 331.42 -537.31 331.40 -524.09 L331.39 -506.99 C331.38 -505.75 333.15 -502.80 333.96 -501.55 C333.98 -501.52 334.22 -501.20 334.24 -501.17 C334.47 -500.90 334.36 -501.01 334.60 -500.80 L334.61 -575.31 C333.73 -574.73 323.88 -564.19 321.90 -562.11 L316.98 -556.67 C315.95 -555.68 315.30 -554.78 314.41 -554.02 Z M260.25 -500.82 L260.48 -501.07 C260.67 -501.30 260.57 -501.14 260.79 -501.46 C260.93 -501.66 261.05 -501.93 261.16 -502.12 C261.69 -503.07 263.32 -505.71 263.42 -506.36 L263.45 -567.13 C264.09 -566.80 276.34 -553.66 277.64 -552.19 C279.96 -549.56 282.32 -547.29 284.86 -544.69 L292.05 -537.27 L294.20 -539.45 C292.44 -541.33 290.52 -543.70 288.61 -545.42 L282.84 -551.52 L293.97 -563.22 L291.27 -565.08 C288.74 -562.59 281.43 -554.64 280.46 -553.91 C277.38 -557.09 273.50 -561.79 270.48 -564.60 C268.32 -566.62 265.33 -570.31 262.99 -572.65 C262.55 -573.10 262.20 -573.45 261.78 -573.92 C260.92 -574.86 261.03 -574.92 260.23 -575.26 Z" fillRule="evenodd" />
              <path d="M260.26 -485.45 C260.78 -485.99 262.94 -491.40 263.56 -492.67 C269.12 -504.00 269.98 -505.49 277.38 -515.67 C280.82 -520.40 285.83 -525.31 290.49 -528.65 C291.42 -529.32 296.15 -532.20 297.36 -532.27 C299.68 -532.40 307.68 -526.23 309.82 -523.96 C313.30 -520.26 313.75 -520.29 317.23 -515.82 C318.03 -514.79 318.76 -513.84 319.55 -512.75 C323.94 -506.77 327.96 -499.74 331.18 -492.74 L334.57 -485.43 C334.69 -487.24 334.63 -489.13 334.62 -490.95 C334.62 -493.28 334.97 -494.01 333.91 -495.79 C328.87 -504.31 327.91 -507.25 321.28 -516.23 C317.77 -520.98 317.18 -521.28 313.78 -524.90 C311.05 -527.81 308.39 -530.17 304.81 -532.48 C303.84 -533.11 298.60 -536.04 297.52 -536.09 C295.67 -536.16 289.20 -532.06 287.12 -530.47 C276.70 -522.54 266.87 -507.34 261.05 -495.91 C259.85 -493.56 260.27 -494.57 260.25 -491.16 C260.24 -489.30 260.16 -487.29 260.26 -485.45" fillRule="evenodd" />
              <path d="M297.33 -483.76 C299.36 -484.85 299.03 -486.41 299.03 -487.78 C299.03 -489.75 299.02 -491.72 299.03 -493.69 L299.03 -516.91 C299.02 -520.63 299.21 -524.88 298.99 -528.53 L295.89 -528.48 C295.62 -525.97 295.83 -494.21 295.82 -488.21 C295.79 -484.66 295.68 -485.10 297.33 -483.76" fillRule="evenodd" />
            </g>
          </g>
        </svg>
      </div>

      {/* Crisp Light Brand Wordmark Lockup */}
      <div className="relative z-10 mt-1 text-center">
        <AminBrandLogo
          variant="wordmark"
          className="mx-auto h-14 w-auto text-[#2B1D16]"
          label={settings.shopName || "AMiN Perfumes"}
        />
        <p className="mt-2 max-w-xs text-[11px] font-medium tracking-wide text-[#755A4A]">
          {settings.tagline || "The Scent of Trust — Artisanal Indian Oud & Pure Attars"}
        </p>
      </div>

      {/* Smooth Champagne Gold Progress Indicator */}
      <div className="relative z-10 mt-6 w-56">
        <div className="h-[2.5px] w-full overflow-hidden rounded-full bg-[#DFD5C7]">
          <div
            className="h-full bg-gradient-to-r from-[#8C705F] via-[#C5A059] to-[#654D3E] transition-all duration-200"
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
        <p className="mt-2.5 text-center text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#8C705F]">
          {statusLabel}
        </p>
      </div>
    </div>
  );
}
