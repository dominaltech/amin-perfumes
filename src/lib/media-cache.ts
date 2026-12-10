"use client";

export const MEDIA_CACHE_NAME = "amin-store-media-v1";
const IV_KEY = "amin_media_iv_v1";
const CV_KEY = "amin_catalog_cv_v1";
const URLS_KEY = "amin_media_urls_v1";

const CORE_LOCAL_IMAGES = [
  "/images/hero-gifting-emerald.webp",
  "/images/hero-oud.webp",
  "/images/hero-men-reserve.webp",
  "/images/hero-attar.webp",
  "/images/hero-bakhoor-ritual.webp",
  "/images/heritage-craft.webp",
  "/images/prod-oud-elixir.webp",
  "/images/prod-royal-attar.webp",
  "/images/prod-blue-aqua.webp",
  "/images/prod-saffron-edp.webp",
  "/images/prod-emerald-oud.webp",
  "/images/prod-bakhoor.webp",
  "/images/prod-gift-box.webp",
];

interface VersionResponse {
  iv: string;
  cv: string;
  u: boolean;
  urls?: string[];
}

export async function syncStoreMediaCache(opts?: {
  onProgress?: (pct: number) => void;
  onCatalogChanged?: () => void;
}): Promise<{ isFirstVisit: boolean; updated: boolean }> {
  if (typeof window === "undefined") {
    return { isFirstVisit: false, updated: false };
  }

  // Register lightweight Cache-First media Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }

  const savedIv = localStorage.getItem(IV_KEY) || "";
  const savedCv = localStorage.getItem(CV_KEY) || "";
  let savedUrls: string[] = [];
  try {
    savedUrls = JSON.parse(localStorage.getItem(URLS_KEY) || "[]") as string[];
  } catch {
    savedUrls = [];
  }

  const isFirstVisit = !savedIv || savedUrls.length === 0;
  opts?.onProgress?.(20);

  let versionData: VersionResponse | null = null;
  try {
    const res = await fetch(
      `/api/catalog/version?iv=${encodeURIComponent(savedIv)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      versionData = (await res.json()) as VersionResponse;
    }
  } catch {
    // Offline or network hiccup — proceed cleanly with local cache
  }

  opts?.onProgress?.(40);

  const cvChanged = Boolean(versionData && savedCv && versionData.cv !== savedCv);
  const imageChanged = Boolean(versionData && !versionData.u);

  const targetUrls = Array.from(
    new Set([
      ...(versionData?.urls && versionData.urls.length > 0
        ? versionData.urls
        : savedUrls),
      ...CORE_LOCAL_IMAGES,
    ])
  );

  if ("caches" in window) {
    try {
      const cache = await caches.open(MEDIA_CACHE_NAME);

      // Remove stale/replaced remote images if DB images updated
      if (imageChanged) {
        const activeSet = new Set(targetUrls);
        const existingReqs = await cache.keys();
        await Promise.all(
          existingReqs
            .filter((req) => !activeSet.has(req.url) && !activeSet.has(new URL(req.url).pathname))
            .map((req) => cache.delete(req))
        );
      }

      // Only fetch images not yet present in browser CacheStorage (0 egress for unchanged!)
      const toFetch: string[] = [];
      for (const u of targetUrls) {
        const matched = await cache.match(u);
        if (!matched) {
          toFetch.push(u);
        }
      }

      if (toFetch.length === 0) {
        opts?.onProgress?.(100);
      } else {
        let done = 0;
        const concurrency = 4;
        for (let i = 0; i < toFetch.length; i += concurrency) {
          const batch = toFetch.slice(i, i + concurrency);
          await Promise.all(
            batch.map(async (u) => {
              try {
                const mode: RequestMode = u.startsWith("http") ? "cors" : "same-origin";
                const resp = await fetch(u, {
                  mode,
                  cache: imageChanged ? "reload" : "default",
                });
                if (resp.ok || resp.type === "opaque") {
                  await cache.put(u, resp);
                }
              } catch {
                // Ignore individual preload network blip
              } finally {
                done += 1;
                opts?.onProgress?.(
                  40 + Math.round((done / toFetch.length) * 60)
                );
              }
            })
          );
        }
      }
    } catch {
      opts?.onProgress?.(100);
    }
  } else {
    opts?.onProgress?.(100);
  }

  if (versionData) {
    localStorage.setItem(IV_KEY, versionData.iv);
    localStorage.setItem(CV_KEY, versionData.cv);
    if (versionData.urls) {
      localStorage.setItem(URLS_KEY, JSON.stringify(versionData.urls));
    }
  }

  if (cvChanged || (savedIv && imageChanged)) {
    opts?.onCatalogChanged?.();
  }

  return { isFirstVisit, updated: cvChanged || imageChanged };
}

