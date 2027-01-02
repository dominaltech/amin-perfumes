"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Heart,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { AminBrandLogo } from "@/components/store/AminBrandLogo";
import { useAppState } from "@/components/providers/AppStateProvider";
import { formatINR } from "@/lib/format";

const NAV_ITEMS = [
  { label: "Shop All", href: "/products" },
  {
    label: "Perfumes",
    href: "/products?category=Perfumes",
    children: [
      { label: "Perfumes", href: "/products?category=Perfumes", category: "Perfumes" },
      { label: "Men's Perfumes", href: "/products?category=Men", category: "Men" },
      { label: "Women's Perfumes", href: "/products?category=Women", category: "Women" },
      { label: "Oud & Woody Notes", href: "/products?scent=Oud+%26+Woody", category: "Oud" },
      { label: "Floral & Rose Notes", href: "/products?scent=Floral+%26+Rose", category: "Women" },
    ],
  },
  { label: "Attar", href: "/products?category=Attar" },
  { label: "Oud Series", href: "/products?category=Oud" },
  { label: "Bakhoor", href: "/products?category=Bakhoor" },
  { label: "Gift Sets", href: "/products?category=Gift+Sets" },
  { label: "Bestsellers", href: "/products?sort=bestsellers" },
];

const ANNOUNCEMENT_SLIDES = [
  {
    text: "Loved. Rated. Repeated. — Shop Bestsellers",
    href: "/products?sort=bestsellers",
  },
  {
    text: "Free Delivery Across India for Perfumes",
    href: "/products?category=Perfumes",
  },
  {
    text: "Small-Batch Perfumes, Pure Attars & Oud — Dispatched Fresh Daily",
    href: "/products",
  },
];

const MENU_CATEGORIES = [
  {
    label: "Shop All",
    subtitle: "Complete Luxury Collection",
    href: "/products",
    category: "",
  },
  {
    label: "Perfumes",
    subtitle: "Signature Luxury Eau de Parfums",
    href: "/products?category=Perfumes",
    category: "Perfumes",
  },
  {
    label: "Perfumes (Men)",
    subtitle: "Woody, Marine & Spicy EDPs",
    href: "/products?category=Men",
    category: "Men",
  },
  {
    label: "Perfumes (Women)",
    subtitle: "Saffron, Rose & Floral Extraits",
    href: "/products?category=Women",
    category: "Women",
  },
  {
    label: "Pure Attar",
    subtitle: "Concentrated Perfume Oils",
    href: "/products?category=Attar",
    category: "Attar",
  },
  {
    label: "Oud Series",
    subtitle: "Aged Assam & Cambodi Agarwood",
    href: "/products?category=Oud",
    category: "Oud",
  },
  {
    label: "Bakhoor & Dakhoon",
    subtitle: "Home Incense & Brass Burners",
    href: "/products?category=Bakhoor",
    category: "Bakhoor",
  },
  {
    label: "Luxury Gift Sets",
    subtitle: "Velvet Coffrets & Discovery Boxes",
    href: "/products?category=Gift+Sets",
    category: "Gift Sets",
  },
  {
    label: "Bestsellers",
    subtitle: "Most Loved Scents Across India",
    href: "/products?sort=bestsellers",
    category: "",
  },
];

const TRENDING_TERMS = [
  { label: "Oud", href: "/products?category=Oud" },
  { label: "Attar", href: "/products?category=Attar" },
  { label: "Saffron", href: "/products?q=Saffron" },
  { label: "White Musk", href: "/products?q=Musk" },
  { label: "Bakhoor", href: "/products?category=Bakhoor" },
  { label: "Gift Sets", href: "/products?category=Gift+Sets" },
  { label: "Men", href: "/products?category=Men" },
  { label: "Women", href: "/products?category=Women" },
];

export function StoreHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    products,
    settings,
    cartCount,
    wishlistIds,
    setCartDrawerOpen,
    activeCustomer,
    addToCart,
  } = useAppState();

  const sortedMenuCategories = useMemo(() => {
    const custom = Array.isArray(settings.categoryConfig)
      ? settings.categoryConfig
        .filter((c) => c.isVisible !== false)
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
      : [];

    if (custom.length === 0) return MENU_CATEGORIES;

    return [
      MENU_CATEGORIES[0],
      ...custom.map((c) => ({
        label: c.label,
        subtitle: c.subtitle || "Explore Luxury Fragrances",
        href: `/products?category=${encodeURIComponent(c.slug)}`,
        category: c.slug,
        imageUrl: c.imageUrl || "",
      })),
      MENU_CATEGORIES[MENU_CATEGORIES.length - 1],
    ];
  }, [settings.categoryConfig]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [megaOpen, setMegaOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const announcementSlides = useMemo(() => {
    const dc = Math.max(0, Number(settings.deliveryCharge ?? 0));
    const thr = Math.max(0, Number(settings.freeDeliveryAbove ?? 0));
    const deliveryText =
      dc <= 0
        ? "Free Delivery Across India on All Orders"
        : thr > 0
        ? `Free Delivery Across India on Orders ₹${thr}+`
        : `Pan-India Express Delivery — Flat ₹${dc}`;
    return [
      ANNOUNCEMENT_SLIDES[0],
      { text: deliveryText, href: "/products" },
      ANNOUNCEMENT_SLIDES[2],
    ];
  }, [settings.deliveryCharge, settings.freeDeliveryAbove]);

  const [announceIdx, setAnnounceIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAnnounceIdx((prev) => (prev + 1) % announcementSlides.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [announcementSlides.length]);

  const isHome = pathname === "/";
  const transparentMode = isHome && !scrolled;

  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY;
        // Hysteresis prevents rapid toggling / shivering around a single threshold
        setScrolled((prev) => (prev ? y > 8 : y > 40));
      });
    };
    setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, searchOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.filter((p) => p.isActive && p.isFeatured).slice(0, 4);
    return products
      .filter(
        (p) =>
          p.isActive &&
          (p.name.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.scentFamily.toLowerCase().includes(q) ||
            p.topNotes.some((n) => n.toLowerCase().includes(q)) ||
            p.heartNotes.some((n) => n.toLowerCase().includes(q)))
      )
      .slice(0, 4);
  }, [products, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    router.push(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  return (
    <>
      <header
        className={`${isHome ? "fixed top-0 left-0 right-0" : "sticky top-0"
          } z-40 w-full`}
      >
        {/* Announcement Strip — keeps constant height on sticky pages so scroll never shivers */}
        <div
          className={`overflow-hidden bg-white text-[11px] text-[#654D3E] ${isHome
              ? scrolled
                ? "h-0 border-b-0 py-0 opacity-0 transition-opacity duration-200"
                : "border-b border-neutral-100 px-4 py-1.5 opacity-100 transition-opacity duration-200"
              : "border-b border-neutral-100 px-4 py-1.5 opacity-100"
            }`}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="hidden md:flex items-center gap-1.5 text-[10px]">
              {announcementSlides.map((s, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnnounceIdx(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    announceIdx === idx ? "w-4 bg-[#8C705F]" : "w-1.5 bg-[#D9C7B2]"
                  }`}
                />
              ))}
            </div>

            <div className="relative h-5 flex-1 overflow-hidden text-center">
              {announcementSlides.map((slide, idx) => (
                <Link
                  key={idx}
                  href={slide.href}
                  className={`absolute inset-0 flex items-center justify-center font-medium transition-all duration-500 ${
                    announceIdx === idx
                      ? "translate-y-0 opacity-100 pointer-events-auto"
                      : idx < announceIdx
                        ? "-translate-y-full opacity-0 pointer-events-none"
                        : "translate-y-full opacity-0 pointer-events-none"
                  }`}
                >
                  <span className="truncate px-2">
                    <span className="text-[#8C705F]">✦</span> {slide.text}{" "}
                    <span className="text-[#8C705F]">✦</span>
                  </span>
                </Link>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-3 text-[10.5px] font-medium text-neutral-600 shrink-0">
              <Link href="/orders" className="hover:text-[#654D3E]">
                Track Order
              </Link>
            </div>
          </div>
        </div>

        {/* Main Nav Bar — Transparent Directly On Pics at top, Frosted Glassmorphism on Scroll */}
        <div
          className={`transition-colors duration-200 ${transparentMode
              ? "bg-transparent text-white border-b border-transparent"
              : "bg-white/90 backdrop-blur-md text-[#654D3E] border-b border-black/8 shadow-[0_8px_30px_rgba(0,0,0,0.06)]"
            }`}
        >
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:h-[68px] lg:px-8">
            <div className="flex items-center gap-1.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open categories menu"
                className={`p-1.5 transition-colors cursor-pointer ${transparentMode
                    ? "text-white hover:text-[#EFE9E3]"
                    : "text-[#654D3E] hover:text-[#8C705F]"
                  }`}
              >
                <Menu className="h-[20px] w-[20px] stroke-[1.7]" />
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search perfumes"
                className={`p-1.5 transition-colors lg:hidden cursor-pointer ${transparentMode
                    ? "text-white hover:text-[#EFE9E3]"
                    : "text-[#654D3E] hover:text-[#8C705F]"
                  }`}
              >
                <Search className="h-[19px] w-[19px] stroke-[1.7]" />
              </button>

              <Link href="/" className="hidden lg:flex items-center gap-2 ml-1 shrink-0">
                <AminBrandLogo
                  variant="mark"
                  className={`h-7 w-auto shrink-0 transition-colors ${transparentMode ? "text-white" : "text-[#654D3E]"
                    }`}
                />
                <AminBrandLogo
                  variant="name"
                  className={`h-[22px] w-auto shrink-0 transition-colors ${transparentMode ? "text-white" : "text-[#654D3E]"
                    }`}
                  label="AMiN"
                />
              </Link>
            </div>

            {/* Mobile Centered Brand Logo */}
            <Link href="/" className="flex items-center gap-1.5 shrink-0 lg:hidden">
              <AminBrandLogo
                variant="mark"
                className={`h-6 w-auto shrink-0 transition-colors ${transparentMode ? "text-white" : "text-[#654D3E]"
                  }`}
              />
              <AminBrandLogo
                variant="name"
                className={`h-[19px] w-auto shrink-0 transition-colors ${transparentMode ? "text-white" : "text-[#654D3E]"
                  }`}
                label="AMiN"
              />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-7">
              {NAV_ITEMS.map((item) =>
                item.children ? (
                  <div
                    key={item.label}
                    className="relative"
                    onMouseEnter={() => setMegaOpen(true)}
                    onMouseLeave={() => setMegaOpen(false)}
                  >
                    <Link
                      href={item.href}
                      className={`inline-flex items-center gap-1 py-5 text-[11.5px] font-medium uppercase tracking-[0.12em] transition-colors ${transparentMode
                          ? "text-white hover:text-[#EFE9E3]"
                          : "text-[#654D3E] hover:text-[#8C705F]"
                        }`}
                    >
                      {item.label}
                      <ChevronDown className="h-3.5 w-3.5" />
                    </Link>
                    {megaOpen && (
                      <div className="animate-fade-up absolute left-0 top-full w-64 border border-[#E6DDD5] bg-white/95 backdrop-blur-xl p-3.5 shadow-xl text-[#654D3E]">
                        <p className="mb-2 px-2 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#8C705F]">
                          Fragrances
                        </p>
                        <div className="flex flex-col gap-1">
                          {sortedMenuCategories
                            .filter((c) => Boolean(c.category))
                            .map((sub) => {
                              const customImg =
                                "imageUrl" in sub ? String(sub.imageUrl ?? "") : "";
                              const subImg =
                                customImg ||
                                products.find(
                                  (p) =>
                                    p.isActive &&
                                    p.category === sub.category &&
                                    Boolean(p.images?.[0])
                                )?.images[0] ||
                                "";
                              return (
                                <Link
                                  key={sub.label}
                                  href={sub.href}
                                  onClick={() => setMegaOpen(false)}
                                  className="flex items-center gap-2.5 rounded-xs px-2 py-1.5 text-xs font-medium text-[#654D3E] hover:bg-[#F8F5F2] hover:text-[#654D3E]"
                                >
                                  {subImg ? (
                                    <img
                                      src={subImg}
                                      alt={sub.label}
                                      className="h-7 w-7 rounded-full object-cover bg-[#F8F5F2]"
                                    />
                                  ) : (
                                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F8F5F2] font-serif text-[10px] font-semibold text-[#654D3E]">
                                      {sub.label.slice(0, 2).toUpperCase()}
                                    </span>
                                  )}
                                  <span>{sub.label}</span>
                                </Link>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`py-2 text-[11.5px] font-medium uppercase tracking-[0.12em] transition-colors ${transparentMode
                        ? "text-white hover:text-[#EFE9E3]"
                        : "text-[#654D3E] hover:text-[#8C705F]"
                      }`}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </nav>

            {/* Right Utility Icons — Clean Icon-Only Bag with Number Badge */}
            <div className="flex items-center gap-1 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search perfumes"
                className={`hidden lg:inline-flex p-2 transition-colors cursor-pointer ${transparentMode
                    ? "text-white hover:text-[#EFE9E3]"
                    : "text-[#654D3E] hover:text-[#8C705F]"
                  }`}
              >
                <Search className="h-[18px] w-[18px] stroke-[1.7]" />
              </button>

              <Link
                href={
                  activeCustomer
                    ? "/profile"
                    : pathname?.startsWith("/products/")
                    ? `/login?next=${encodeURIComponent(pathname)}`
                    : "/login"
                }
                aria-label="Customer account"
                className={`inline-flex items-center gap-1.5 p-1.5 sm:p-2 transition-colors ${transparentMode
                    ? "text-white hover:text-[#EFE9E3]"
                    : "text-[#654D3E] hover:text-[#8C705F]"
                  }`}
              >
                <User className="h-[19px] w-[19px] stroke-[1.7]" />
                <span className="hidden xl:inline text-[11px] font-medium max-w-20 truncate">
                  {activeCustomer ? activeCustomer.name.split(" ")[0] : "Account"}
                </span>
              </Link>

              <Link
                href="/products?wishlist=1"
                aria-label="Wishlist"
                className={`relative p-1.5 sm:p-2 transition-colors ${transparentMode
                    ? "text-white hover:text-[#EFE9E3]"
                    : "text-[#654D3E] hover:text-[#8C705F]"
                  }`}
              >
                <Heart className="h-[19px] w-[19px] stroke-[1.7]" />
                {wishlistIds.length > 0 && (
                  <span className="absolute right-0 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8C705F] px-1 text-[9px] font-bold text-white">
                    {wishlistIds.length}
                  </span>
                )}
              </Link>

              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                aria-label="Open shopping cart"
                className={`relative p-1.5 sm:p-2 transition-colors cursor-pointer ${transparentMode
                    ? "text-white hover:text-[#EFE9E3]"
                    : "text-[#654D3E] hover:text-[#8C705F]"
                  }`}
              >
                <ShoppingBag className="h-[19px] w-[19px] stroke-[1.7]" />
                <span
                  className={`absolute right-0 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold ${transparentMode
                      ? "bg-[#EFE9E3] text-[#654D3E]"
                      : "bg-[#654D3E] text-white"
                    }`}
                >
                  {cartCount}
                </span>
              </button>
            </div>
          </div>
        </div>

      </header>

      {/* Left-Sliding Hamburger Drawer (rendered outside <header> so it always fills full mobile viewport) */}
      {menuOpen && (
        <div className="fixed inset-0 z-[70] flex h-[100dvh] w-full">
          <div className="animate-slide-left relative flex h-full w-[88vw] max-w-sm flex-col bg-white text-[#654D3E] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#E6DDD5] bg-[#F8F5F2] px-5 py-4">
              <div className="flex items-center gap-2">
                <AminBrandLogo
                  variant="mark"
                  className="h-7 w-auto shrink-0 text-[#654D3E]"
                />
                <AminBrandLogo
                  variant="name"
                  className="h-[21px] w-auto shrink-0 text-[#654D3E]"
                  label="AMiN"
                />
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 text-[#654D3E] hover:text-[#8C705F]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain bg-white px-4 py-4">
              <div className="space-y-2">
                {sortedMenuCategories.map((cat) => {
                  const customImg =
                    "imageUrl" in cat ? String(cat.imageUrl ?? "") : "";
                  const catImg =
                    customImg ||
                    (cat.category
                      ? products.find(
                        (p) =>
                          p.isActive &&
                          p.category === cat.category &&
                          Boolean(p.images?.[0])
                      )
                      : products.find((p) => p.isActive && Boolean(p.images?.[0]))
                    )?.images[0] ||
                    "";
                  return (
                    <Link
                      key={cat.label}
                      href={cat.href}
                      onClick={() => setMenuOpen(false)}
                      className="group flex items-center gap-3.5 rounded-[4px] border border-neutral-100 bg-white p-2.5 transition-colors hover:border-[#8C705F] hover:bg-[#F8F5F2]"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-neutral-200 bg-[#F8F5F2]">
                        {catImg ? (
                          <img
                            src={catImg}
                            alt={cat.label}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <span className="font-serif text-xs font-semibold text-[#654D3E]">
                            {cat.label.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#654D3E]">
                          {cat.label}
                        </p>
                        <p className="truncate text-[11px] text-neutral-500">
                          {cat.subtitle}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-neutral-400 group-hover:text-[#8C705F]" />
                    </Link>
                  );
                })}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#E6DDD5] pt-4">
                <Link
                  href={
                    activeCustomer
                      ? "/profile"
                      : pathname?.startsWith("/products/")
                      ? `/login?next=${encodeURIComponent(pathname)}`
                      : "/login"
                  }
                  onClick={() => setMenuOpen(false)}
                  className="btn-ajmal-outline py-2.5 text-[10.5px]"
                >
                  <User className="h-3.5 w-3.5" />
                  {activeCustomer ? "Profile" : "Sign In"}
                </Link>
                <Link
                  href="/orders"
                  onClick={() => setMenuOpen(false)}
                  className="btn-ajmal-outline py-2.5 text-[10.5px]"
                >
                  <Package className="h-3.5 w-3.5" />
                  My Orders
                </Link>
              </div>
            </div>
          </div>
          <div
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
        </div>
      )}

      {/* Search Overlay (rendered outside <header> so it covers full mobile viewport) */}
      {searchOpen && (
        <div className="fixed inset-0 z-[70] h-[100dvh] bg-black/45 backdrop-blur-xs">
          <div className="animate-fade-up bg-white border-b border-[#E6DDD5] px-4 py-5 shadow-xl text-[#654D3E]">
            <div className="mx-auto max-w-4xl">
              <div className="flex items-center gap-3">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex flex-1 items-center gap-2.5 rounded-full border border-neutral-300 bg-[#F8F5F2] px-4 py-2.5 focus-within:border-[#654D3E] focus-within:bg-white"
                >
                  <Search className="h-4 w-4 text-neutral-500" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search for Oud, Attar, Saffron..."
                    className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-500"
                  />
                </form>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="p-2 text-neutral-600 hover:text-[#654D3E]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5">
                <p className="mb-2.5 text-xs font-semibold text-[#654D3E]">
                  Trending Searches
                </p>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_TERMS.map((term) => (
                    <Link
                      key={term.label}
                      href={term.href}
                      onClick={() => setSearchOpen(false)}
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-medium text-[#654D3E] hover:border-[#654D3E] transition-colors"
                    >
                      <ArrowUpRight className="h-3 w-3 text-neutral-500" />
                      {term.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <p className="mb-3 text-xs font-semibold text-[#654D3E]">
                  {searchQuery.trim() ? "Matching Products" : "Top Products"}
                </p>
                <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-4">
                  {searchResults.map((p) => {
                    const v = p.variants[0];
                    const off =
                      v?.mrp && v.mrp > v.price
                        ? Math.round(((v.mrp - v.price) / v.mrp) * 100)
                        : 0;
                    return (
                      <div
                        key={p.id}
                        className="flex w-40 shrink-0 flex-col sm:w-auto"
                      >
                        <Link
                          href={`/products/${p.slug}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex aspect-square items-center justify-center overflow-hidden bg-[#F8F5F2]"
                        >
                          {p.images[0] ? (
                            <img
                              src={p.images[0]}
                              alt={p.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Sparkles className="h-6 w-6 text-[#8C705F]/60" />
                          )}
                        </Link>
                        <Link
                          href={`/products/${p.slug}`}
                          onClick={() => setSearchOpen(false)}
                          className="mt-2 line-clamp-1 text-xs font-medium text-[#654D3E] hover:underline"
                        >
                          {p.name} ({v?.mlSize})
                        </Link>
                        {off > 0 && (
                          <span className="text-[11px] font-semibold text-[#1E7E34]">
                            {off}% off
                          </span>
                        )}
                        <div className="mt-0.5 flex items-baseline gap-1.5 text-xs">
                          <span className="font-bold">{formatINR(v?.price ?? 0)}</span>
                          {v?.mrp && (
                            <span className="text-[10px] text-neutral-400 line-through">
                              {formatINR(v.mrp)}
                            </span>
                          )}
                        </div>
                        {v && (
                          <button
                            type="button"
                            onClick={() => {
                              addToCart(p, v.id, 1);
                              setSearchOpen(false);
                              router.push("/cart");
                            }}
                            className="btn-ajmal-dark mt-2 py-2 text-[10px]"
                          >
                            Add to Cart
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          <div className="h-full w-full" onClick={() => setSearchOpen(false)} />
        </div>
      )}
    </>
  );
}
