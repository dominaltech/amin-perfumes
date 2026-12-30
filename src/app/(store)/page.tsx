"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useAppState } from "@/components/providers/AppStateProvider";
import { HomeReviewsSection } from "@/components/store/HomeReviewsSection";
import { ProductCard } from "@/components/store/ProductCard";
import {
  getCachedMediaObjectUrl,
  peekCachedMediaObjectUrl,
} from "@/lib/media-cache";
import { BannerAd, CategoryConfigItem } from "@/lib/types";

const FALLBACK_HERO_SLIDES: BannerAd[] = [
  {
    id: "fallback-bn-1",
    eyebrow: "The Art of",
    title: "Gifting",
    subtitle: "Fragrances For Every Occasion.",
    ctaLabel: "Shop Now",
    link: "/products?category=Gift+Sets",
    image: "/images/hero-gifting-emerald.webp",
    theme: "dark",
    position: "HERO",
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    sortOrder: 1,
    isActive: true,
  },
  {
    id: "fallback-bn-2",
    eyebrow: "The Art of",
    title: "Sovereign Oud",
    subtitle: "Aged Assam Agarwood & Concentrated Oils.",
    ctaLabel: "Shop Now",
    link: "/products?category=Oud",
    image: "/images/hero-oud.webp",
    theme: "dark",
    position: "HERO",
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    sortOrder: 2,
    isActive: true,
  },
  {
    id: "fallback-bn-3",
    eyebrow: "Reserve Edition",
    title: "For Him",
    subtitle: "Crisp Bergamot, Sea Salt & Atlas Cedar.",
    ctaLabel: "Shop Now",
    link: "/products?category=Men",
    image: "/images/hero-men-reserve.webp",
    theme: "dark",
    position: "HERO",
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    sortOrder: 3,
    isActive: true,
  },
  {
    id: "fallback-bn-4",
    eyebrow: "Signature Collection",
    title: "Saffron & Rose",
    subtitle: "Luminous Damask Rose & Golden Amber.",
    ctaLabel: "Shop Now",
    link: "/products?category=Women",
    image: "/images/hero-attar.webp",
    theme: "light",
    position: "HERO",
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    sortOrder: 4,
    isActive: true,
  },
  {
    id: "fallback-bn-5",
    eyebrow: "Sacred Home Rituals",
    title: "Royal Bakhoor",
    subtitle: "Hand-Carved Brass Burners & Agarwood Incense.",
    ctaLabel: "Shop Now",
    link: "/products?category=Bakhoor",
    image: "/images/hero-bakhoor-ritual.webp",
    theme: "dark",
    position: "HERO",
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    sortOrder: 5,
    isActive: true,
  },
  {
    id: "fallback-bn-6",
    eyebrow: "Artisanal Heritage",
    title: "Pure Attars",
    subtitle: "Traditional Copper Deg Distillation Since 1978.",
    ctaLabel: "Shop Now",
    link: "/products?category=Attar",
    image: "/images/heritage-craft.webp",
    theme: "dark",
    position: "HERO",
    startDate: "2026-01-01",
    endDate: "2027-12-31",
    sortOrder: 6,
    isActive: true,
  },
];

const DEFAULT_CATEGORY_TILES: CategoryConfigItem[] = [
  { slug: "Oud", label: "Oud Series", imageUrl: "", sortOrder: 1, isVisible: true },
  { slug: "Attar", label: "Pure Attar", imageUrl: "", sortOrder: 2, isVisible: true },
  { slug: "Men", label: "Men", imageUrl: "", sortOrder: 3, isVisible: true },
  { slug: "Women", label: "Women", imageUrl: "", sortOrder: 4, isVisible: true },
  { slug: "Perfumes", label: "Perfumes", imageUrl: "", sortOrder: 5, isVisible: true },
  { slug: "Bakhoor", label: "Bakhoor", imageUrl: "", sortOrder: 6, isVisible: true },
  { slug: "Gift Sets", label: "Gift Sets", imageUrl: "", sortOrder: 7, isVisible: true },
];

const BESTSELLER_TABS = [
  { id: "ALL", label: "ALL" },
  { id: "Men", label: "HIM" },
  { id: "Women", label: "HER" },
  { id: "Attar", label: "ATTAR" },
  { id: "Gift Sets", label: "GIFTING" },
] as const;

export default function HomePage() {
  const { loading, banners, products, settings } = useAppState();
  const dbHeroSlides = banners
    .filter((b) => b.isActive && b.position === "HERO")
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const heroSlides =
    dbHeroSlides.length > 0 ? dbHeroSlides : FALLBACK_HERO_SLIDES;

  const categoryTiles = useMemo(() => {
    const src =
      Array.isArray(settings.categoryConfig) &&
      settings.categoryConfig.length > 0
        ? settings.categoryConfig
        : DEFAULT_CATEGORY_TILES;
    return src
      .filter((c) => c.isVisible !== false)
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [settings.categoryConfig]);

  const promoVideoRemoteUrl = (settings.promoVideoUrl ?? "").trim();
  const [cachedVideoSrc, setCachedVideoSrc] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    if (!promoVideoRemoteUrl) {
      setCachedVideoSrc("");
      return;
    }
    const instant = peekCachedMediaObjectUrl(promoVideoRemoteUrl);
    if (instant) {
      setCachedVideoSrc(instant);
      return;
    }
    getCachedMediaObjectUrl(promoVideoRemoteUrl)
      .then((resolvedUrl) => {
        if (!cancelled) {
          setCachedVideoSrc(resolvedUrl || promoVideoRemoteUrl);
        }
      })
      .catch(() => {
        if (!cancelled) setCachedVideoSrc(promoVideoRemoteUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [promoVideoRemoteUrl]);

  const [slideIdx, setSlideIdx] = useState(0);
  const [bestsellerTab, setBestsellerTab] = useState<string>("ALL");
  const touchStartX = useRef<number | null>(null);
  const promoSectionRef = useRef<HTMLElement | null>(null);
  const promoVideoRef = useRef<HTMLVideoElement | null>(null);
  const [videoMutedNotice, setVideoMutedNotice] = useState(false);

  useEffect(() => {
    const section = promoSectionRef.current;
    const video = promoVideoRef.current;
    if (!section || !video || !cachedVideoSrc) return;

    const tryPlayWithSound = async () => {
      try {
        video.currentTime = 0;
      } catch {
        // ignore seek error before metadata ready
      }
      try {
        video.muted = false;
        await video.play();
        setVideoMutedNotice(false);
      } catch {
        // If browser requires gesture before audio autoplay, start muted & offer 1-tap unmute
        video.muted = true;
        setVideoMutedNotice(true);
        await video.play().catch(() => {});
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          void tryPlayWithSound();
        } else {
          video.pause();
          try {
            video.currentTime = 0;
          } catch {
            // ignore seek error
          }
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(section);
    return () => observer.disconnect();
  }, [cachedVideoSrc]);

  useEffect(() => {
    if (heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [heroSlides.length]);

  const safeSlideIdx = slideIdx % Math.max(1, heroSlides.length);
  const activeProducts = products.filter((p) => p.isActive);

  const bestsellers = activeProducts
    .filter((p) => {
      if (bestsellerTab === "ALL") return p.isFeatured;
      return (
        p.category === bestsellerTab ||
        (p.tags?.includes(bestsellerTab as never) ?? false)
      );
    })
    .slice(0, 4);

  const newArrivals = activeProducts.filter((p) => p.isNewArrival).slice(0, 4);

  const goPrev = () => {
    if (heroSlides.length === 0) return;
    setSlideIdx((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const goNext = () => {
    if (heroSlides.length === 0) return;
    setSlideIdx((prev) => (prev + 1) % heroSlides.length);
  };

  return (
    <div className="bg-white">
      {/* 1. Blur & Clear 6-Slide Hero Slider */}
      {heroSlides.length > 0 && (
        <section
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || heroSlides.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const diff = touchStartX.current - endX;
            if (Math.abs(diff) > 36) {
              if (diff > 0) goNext();
              else goPrev();
            }
            touchStartX.current = null;
          }}
          className="relative mt-[28px] h-[570px] sm:h-[620px] lg:h-[670px] w-full overflow-hidden bg-[#3B2C23] select-none"
        >
          {heroSlides.map((slide, idx) => {
            const isActive = idx === safeSlideIdx;
            return (
              <div
                key={slide.id}
                className={`absolute inset-0 h-full w-full transition-all duration-700 ease-out ${
                  isActive
                    ? "z-10 opacity-100 blur-0 scale-100"
                    : "z-0 opacity-0 blur-md scale-105 pointer-events-none"
                }`}
              >
                <img
                  src={slide.image}
                  alt={slide.title}
                  loading="eager"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                <div
                  className={`absolute inset-0 ${
                    slide.theme === "dark"
                      ? "bg-gradient-to-b from-[#3B2C23]/75 via-[#3B2C23]/30 to-[#3B2C23]/55"
                      : "bg-gradient-to-b from-[#3B2C23]/60 via-[#F8F5F2]/45 to-[#3B2C23]/25"
                  }`}
                />

                <div className="relative z-20 mx-auto flex h-full max-w-4xl flex-col items-center justify-start px-5 pt-20 sm:pt-24 text-center">
                  <p
                    className={`font-serif text-lg sm:text-xl italic ${
                      slide.theme === "dark"
                        ? "text-[#EFE9E3]"
                        : "text-[#654D3E]"
                    }`}
                  >
                    {slide.eyebrow}
                  </p>
                  <h1
                    className={`mt-1 font-serif text-4xl sm:text-6xl lg:text-7xl font-semibold tracking-tight leading-[1.04] ${
                      slide.theme === "dark" ? "text-white" : "text-[#654D3E]"
                    }`}
                  >
                    {slide.title}
                  </h1>
                  <p
                    className={`mt-2.5 max-w-lg text-xs sm:text-sm font-medium ${
                      slide.theme === "dark"
                        ? "text-white/90"
                        : "text-[#654D3E]"
                    }`}
                  >
                    {slide.subtitle}
                  </p>
                  <div className="mt-5">
                    <Link
                      href={slide.link}
                      className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                        slide.theme === "dark"
                          ? "bg-white text-[#2B1D16] hover:bg-[#EFE9E3]"
                          : "bg-[#654D3E] text-white hover:bg-[#4e3b2f]"
                      }`}
                    >
                      {slide.ctaLabel || "Shop Now"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}

          {heroSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="hidden sm:flex absolute left-4 top-1/2 z-20 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#2B1D16]/45 text-white backdrop-blur-xs hover:bg-[#2B1D16]/75 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="hidden sm:flex absolute right-4 top-1/2 z-20 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#2B1D16]/45 text-white backdrop-blur-xs hover:bg-[#2B1D16]/75 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          {heroSlides.length > 1 && (
            <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#2B1D16]/45 px-3 py-1.5 backdrop-blur-xs">
              {heroSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-2 rounded-full transition-all duration-300 ${
                    idx === safeSlideIdx
                      ? "w-5 bg-white"
                      : "w-2 bg-white/45 hover:bg-white/75"
                  }`}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. OUR BESTSELLERS with Interactive HIM | HER | ATTAR | GIFTING Tabs */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-2xl font-medium tracking-[0.06em] uppercase text-[#654D3E]">
              Our Bestsellers
            </h2>
            <div className="mt-2.5 flex flex-wrap items-center gap-4 sm:gap-6 border-b border-[#E6DDD5] pb-2">
              {BESTSELLER_TABS.map((tab) => {
                const active = bestsellerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBestsellerTab(tab.id)}
                    className={`relative text-[11px] sm:text-xs font-semibold tracking-[0.14em] uppercase transition-colors cursor-pointer ${
                      active
                        ? "text-[#654D3E]"
                        : "text-[#8C705F] hover:text-[#654D3E]"
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span className="absolute -bottom-[9px] left-0 right-0 h-[2px] bg-[#654D3E]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <Link
            href={
              bestsellerTab === "ALL"
                ? "/products?sort=bestsellers"
                : `/products?category=${encodeURIComponent(bestsellerTab)}`
            }
            className="btn-ajmal-outline shrink-0 px-4 py-2 text-[11px]"
          >
            View More
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {loading && activeProducts.length === 0
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-3">
                  <div className="aspect-square bg-[#F8F5F2]" />
                  <div className="h-3 w-1/3 bg-[#F0E9E2]" />
                  <div className="h-4 w-3/4 bg-[#F0E9E2]" />
                  <div className="h-8 w-full bg-[#F8F5F2]" />
                </div>
              ))
            : bestsellers.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>
      </section>

      {/* 3. Shop By Category Circles */}
      <section className="border-y border-[#E6DDD5] bg-[#F8F5F2] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-2xl font-medium tracking-[0.06em] uppercase text-[#654D3E]">
              Shop By Category
            </h2>
            <Link
              href="/products"
              className="text-xs font-medium text-[#654D3E] hover:underline"
            >
              All Categories
            </Link>
          </div>

          <div className="no-scrollbar mt-7 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 lg:grid lg:grid-cols-7 lg:gap-4 lg:overflow-visible">
            {categoryTiles.map((cat) => {
              const catImg =
                cat.imageUrl ||
                activeProducts.find(
                  (p) => p.category === cat.slug && Boolean(p.images?.[0])
                )?.images[0] ||
                "";
              return (
                <Link
                  key={`${cat.slug}-${cat.label}`}
                  href={`/products?category=${encodeURIComponent(cat.slug)}`}
                  className="group flex w-24 shrink-0 snap-start flex-col items-center text-center sm:w-28 lg:w-auto"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-full border border-[#E6DDD5] bg-white p-1 transition-all duration-300 group-hover:border-[#654D3E]">
                    <div className="h-full w-full overflow-hidden rounded-full bg-[#F8F5F2]">
                      {catImg ? (
                        <img
                          src={catImg}
                          alt={cat.label}
                          loading="eager"
                          decoding="async"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#F8F5F2] to-[#EFE9E3] font-serif text-lg font-semibold text-[#654D3E]">
                          {cat.label.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                  <h3 className="mt-2.5 text-xs font-semibold text-[#654D3E]">
                    {cat.label}
                  </h3>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Clean White-Background Promo Video Showcase (Auto-Starts with Sound When In View) */}
      {cachedVideoSrc && (
        <section
          ref={promoSectionRef}
          data-testid="promo-video-section"
          className="bg-white py-12 sm:py-16"
        >
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
            <div className="relative mx-auto overflow-hidden bg-white">
              <video
                ref={promoVideoRef}
                key={cachedVideoSrc}
                src={cachedVideoSrc}
                loop
                playsInline
                controls
                preload="auto"
                onVolumeChange={(e) => setVideoMutedNotice(e.currentTarget.muted)}
                className="mx-auto block h-auto max-h-[72vh] w-full bg-white object-contain sm:max-h-[520px]"
              />
              {videoMutedNotice && (
                <button
                  type="button"
                  onClick={() => {
                    const v = promoVideoRef.current;
                    if (!v) return;
                    v.muted = false;
                    void v.play().catch(() => {});
                    setVideoMutedNotice(false);
                  }}
                  className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD5] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#654D3E] shadow-md backdrop-blur-xs hover:bg-white cursor-pointer"
                >
                  <VolumeX className="h-3.5 w-3.5" /> Tap for Sound
                </button>
              )}
              {!videoMutedNotice && (
                <button
                  type="button"
                  aria-label="Mute video"
                  onClick={() => {
                    const v = promoVideoRef.current;
                    if (!v) return;
                    v.muted = true;
                    setVideoMutedNotice(true);
                  }}
                  className="hidden sm:inline-flex absolute right-3 top-3 items-center justify-center rounded-full border border-[#E6DDD5] bg-white/85 p-2 text-[#654D3E] shadow-sm backdrop-blur-xs hover:bg-white cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {Boolean((settings.promoVideoSubtitle ?? "").trim()) && (
              <p className="mx-auto mt-4 max-w-2xl text-xs sm:text-sm leading-relaxed text-[#654D3E]">
                {settings.promoVideoSubtitle?.trim()}
              </p>
            )}

            <div className="mt-5 flex justify-center">
              <Link
                href={settings.promoVideoLink || "/products"}
                className="btn-ajmal-dark inline-flex items-center gap-2 px-7 py-3 text-[11px]"
              >
                Explore Products <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 5. New Arrivals */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-2xl font-medium tracking-[0.06em] uppercase text-[#654D3E]">
            New Arrivals
          </h2>
          <Link
            href="/products"
            className="btn-ajmal-outline px-4 py-2 text-[11px]"
          >
            View All
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {loading && activeProducts.length === 0
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="animate-pulse space-y-3">
                  <div className="aspect-square bg-[#F8F5F2]" />
                  <div className="h-3 w-1/3 bg-[#F0E9E2]" />
                  <div className="h-4 w-3/4 bg-[#F0E9E2]" />
                  <div className="h-8 w-full bg-[#F8F5F2]" />
                </div>
              ))
            : newArrivals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
        </div>
      </section>

      {/* 6. Admin-Curated Client Reviews (Single Static or Auto-Sliding Carousel) */}
      <HomeReviewsSection />
    </div>
  );
}
