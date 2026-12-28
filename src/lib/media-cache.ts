"use client";

export const MEDIA_CACHE_NAME = "amin-store-media-v2";
const IDB_NAME = "amin_store_media_idb";
const IDB_STORE = "media";
const IV_KEY = "amin_media_iv_v2";
const CV_KEY = "amin_catalog_cv_v1";
const URLS_KEY = "amin_media_urls_v1";
const SNAPSHOT_KEY = "amin_catalog_snapshot_v3";

const CORE_LOCAL_IMAGES = [
  "/images/hero-gifting-emerald.webp",
  "/images/hero-oud.webp",
  "/images/hero-men-reserve.webp",
  "/images/hero-attar.webp",
  "/images/hero-bakhoor-ritual.webp",
  "/images/heritage-craft.webp",
];

const VIDEO_KEY = "amin_media_pv_v1";

interface VersionResponse {
  iv: string;
  cv: string;
  u: boolean;
  promoVideoUrl?: string | null;
  urls?: string[];
}

interface IdbMediaEntry {
  url: string;
  blob: Blob;
  contentType: string;
  updatedAt: number;
}

function openMediaIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "url" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbGet(db: IDBDatabase, url: string): Promise<IdbMediaEntry | undefined> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(url);
      req.onsuccess = () => resolve(req.result as IdbMediaEntry | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

function idbPut(db: IDBDatabase, entry: IdbMediaEntry): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function idbKeys(db: IDBDatabase): Promise<string[]> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAllKeys();
      req.onsuccess = () => resolve((req.result as string[]) || []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

function idbDelete(db: IDBDatabase, url: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(url);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function syncStoreMediaCache(opts?: {
  onProgress?: (pct: number) => void;
  onCatalogChanged?: () => void;
}): Promise<{ isFirstVisit: boolean; updated: boolean; durationMs: number }> {
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (typeof window === "undefined") {
    return { isFirstVisit: false, updated: false, durationMs: 0 };
  }

  // Register lightweight Cache-First media Service Worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }

  const savedIv = localStorage.getItem(IV_KEY) || "";
  const savedCv = localStorage.getItem(CV_KEY) || "";
  const savedVideoUrl = localStorage.getItem(VIDEO_KEY) || "";
  let savedUrls: string[] = [];
  try {
    savedUrls = JSON.parse(localStorage.getItem(URLS_KEY) || "[]") as string[];
  } catch {
    savedUrls = [];
  }

  const isFirstVisit = !savedIv || savedUrls.length === 0;
  opts?.onProgress?.(18);

  let versionData: VersionResponse | null = null;
  try {
    const res = await fetch(
      `/api/catalog/version?iv=${encodeURIComponent(savedIv)}&cv=${encodeURIComponent(savedCv)}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      versionData = (await res.json()) as VersionResponse;
    }
  } catch {
    // Offline or network hiccup — proceed cleanly with local cache
  }

  opts?.onProgress?.(35);

  const cvChanged = Boolean(versionData && savedCv && versionData.cv !== savedCv);
  const imageChanged = Boolean(versionData && !versionData.u);

  const activePromoVideo =
    (versionData?.promoVideoUrl !== undefined
      ? versionData.promoVideoUrl
      : savedVideoUrl) || "";

  // Kick off promo video preload immediately in parallel so it is buffered before preloader closes
  const promoVideoTask = activePromoVideo
    ? getCachedMediaObjectUrl(activePromoVideo).then((resolvedUrl) => {
        if (typeof document === "undefined" || !resolvedUrl) return;
        return new Promise<void>((resolve) => {
          const v = document.createElement("video");
          v.muted = true;
          v.preload = "auto";
          const doneTimer = window.setTimeout(resolve, 2500);
          const finish = () => {
            window.clearTimeout(doneTimer);
            resolve();
          };
          v.onloadeddata = finish;
          v.oncanplay = finish;
          v.onerror = finish;
          v.src = resolvedUrl;
          v.load();
        });
      })
    : Promise.resolve();

  const rawRemoteUrls =
    versionData?.urls && versionData.urls.length > 0
      ? versionData.urls
      : savedUrls;

  // Front-page hero/category media (promo video already runs in parallel via promoVideoTask)
  const targetUrls = Array.from(
    new Set([
      ...CORE_LOCAL_IMAGES,
      ...rawRemoteUrls.filter((u) => u !== activePromoVideo),
    ])
  );

  const db = await openMediaIdb();

  if ("caches" in window) {
    try {
      const cache = await caches.open(MEDIA_CACHE_NAME);

      // Remove stale/replaced remote images if DB images updated
      if (imageChanged) {
        const activeSet = new Set(targetUrls);
        const existingReqs = await cache.keys();
        await Promise.all(
          existingReqs
            .filter(
              (req) =>
                !activeSet.has(req.url) &&
                !activeSet.has(new URL(req.url).pathname)
            )
            .map((req) => cache.delete(req))
        );
        if (db) {
          const idbAll = await idbKeys(db);
          await Promise.all(
            idbAll
              .filter((k) => !activeSet.has(k))
              .map((k) => idbDelete(db, k))
          );
        }
      }

      // Check both CacheStorage and IndexedDB for zero-egress hits
      const toFetch: string[] = [];
      for (const u of targetUrls) {
        const matched = await cache.match(u);
        if (matched) continue;

        if (db) {
          const fromIdb = await idbGet(db, u);
          if (fromIdb?.blob) {
            await cache.put(
              u,
              new Response(fromIdb.blob, {
                status: 200,
                headers: {
                  "Content-Type": fromIdb.contentType || "image/webp",
                  "Cache-Control": "public, max-age=31536000, immutable",
                },
              })
            );
            continue;
          }
        }
        toFetch.push(u);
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
                const mode: RequestMode = u.startsWith("http")
                  ? "cors"
                  : "same-origin";
                const resp = await fetch(u, {
                  mode,
                  cache: "default",
                });
                if (resp.ok || resp.type === "opaque") {
                  await cache.put(u, resp.clone());
                  if (db && resp.ok) {
                    const blob = await resp.blob();
                    await idbPut(db, {
                      url: u,
                      blob,
                      contentType:
                        resp.headers.get("Content-Type") ||
                        blob.type ||
                        "image/webp",
                      updatedAt: Date.now(),
                    });
                  }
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
      // Pre-decode top front-page images in browser memory so hero & category render with zero pop-in
      const frontImagesToWarm = targetUrls
        .filter((u) => !/\.(webm|mp4|mov)(\?|$)/i.test(u) && !u.includes("/videos/"))
        .slice(0, 12);
      await Promise.all([
        promoVideoTask,
        ...frontImagesToWarm.map(
          (imgUrl) =>
            new Promise<void>((resolve) => {
              const img = new Image();
              img.decoding = "async";
              const doneTimer = window.setTimeout(resolve, 1500);
              const finish = () => {
                window.clearTimeout(doneTimer);
                resolve();
              };
              img.onload = finish;
              img.onerror = finish;
              img.src = imgUrl;
            })
        ),
      ]);
      opts?.onProgress?.(100);
    } catch {
      opts?.onProgress?.(100);
    }
  } else {
    await promoVideoTask;
    opts?.onProgress?.(100);
  }

  if (db) {
    try {
      db.close();
    } catch {
      // ignore
    }
  }

  if (versionData) {
    localStorage.setItem(IV_KEY, versionData.iv);
    localStorage.setItem(CV_KEY, versionData.cv);
    if (versionData.promoVideoUrl !== undefined) {
      localStorage.setItem(VIDEO_KEY, versionData.promoVideoUrl || "");
    }
    if (versionData.urls) {
      localStorage.setItem(URLS_KEY, JSON.stringify(versionData.urls));
    }
  }

  if (cvChanged || (savedIv && imageChanged)) {
    opts?.onCatalogChanged?.();
  }

  const finishedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    isFirstVisit,
    updated: cvChanged || imageChanged,
    durationMs: Math.round(finishedAt - startedAt),
  };
}

export interface CatalogSnapshot<P = unknown, B = unknown, S = unknown> {
  cv: string;
  products: P[];
  banners: B[];
  settings: S | null;
  savedAt: number;
}

export function readCatalogSnapshot<P = unknown, B = unknown, S = unknown>(): CatalogSnapshot<P, B, S> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CatalogSnapshot<P, B, S>;
    if (!parsed || typeof parsed.cv !== "string" || !Array.isArray(parsed.products)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeCatalogSnapshot<P = unknown, B = unknown, S = unknown>(
  snapshot: CatalogSnapshot<P, B, S>
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota overflow
  }
}

const memoryObjectUrls = new Map<string, string>();
const inFlightObjectUrlFetches = new Map<string, Promise<string>>();

export function peekCachedMediaObjectUrl(url: string): string | null {
  const cleanUrl = String(url ?? "").trim();
  if (!cleanUrl) return null;
  return memoryObjectUrls.get(cleanUrl) ?? null;
}

/**
 * Fetches & permanently caches a media binary (such as the Promo Video)
 * in browser IndexedDB + CacheStorage + in-memory blob map keyed by its immutable CDN URL
 * so concurrent preloads and return visits replay smoothly in 0ms with ZERO duplicate fetches.
 */
export async function getCachedMediaObjectUrl(url: string): Promise<string> {
  const cleanUrl = String(url ?? "").trim();
  if (!cleanUrl || typeof window === "undefined") return cleanUrl;

  const mem = memoryObjectUrls.get(cleanUrl);
  if (mem) return mem;

  const pending = inFlightObjectUrlFetches.get(cleanUrl);
  if (pending) return pending;

  const task = (async () => {
    const db = await openMediaIdb();
    if (db) {
      try {
        const existing = await idbGet(db, cleanUrl);
        if (existing?.blob && existing.blob.size > 0) {
          const objUrl = URL.createObjectURL(existing.blob);
          memoryObjectUrls.set(cleanUrl, objUrl);
          return objUrl;
        }
      } catch {
        // fall through to fetch
      }
    }

    try {
      if ("caches" in window) {
        const cache = await caches.open(MEDIA_CACHE_NAME);
        const cachedResp = await cache.match(cleanUrl);
        if (cachedResp && cachedResp.ok) {
          const blob = await cachedResp.blob();
          if (blob.size > 0) {
            if (db) {
              await idbPut(db, {
                url: cleanUrl,
                blob,
                contentType:
                  cachedResp.headers.get("Content-Type") ||
                  blob.type ||
                  "video/webm",
                updatedAt: Date.now(),
              });
            }
            const objUrl = URL.createObjectURL(blob);
            memoryObjectUrls.set(cleanUrl, objUrl);
            return objUrl;
          }
        }
      }

      const mode: RequestMode = cleanUrl.startsWith("http")
        ? "cors"
        : "same-origin";
      const resp = await fetch(cleanUrl, { mode, cache: "default" });
      if (resp.ok) {
        const blob = await resp.blob();
        if (db && blob.size > 0) {
          await idbPut(db, {
            url: cleanUrl,
            blob,
            contentType:
              resp.headers.get("Content-Type") || blob.type || "video/webm",
            updatedAt: Date.now(),
          });
        }
        if ("caches" in window && blob.size > 0) {
          try {
            const cache = await caches.open(MEDIA_CACHE_NAME);
            await cache.put(
              cleanUrl,
              new Response(blob, {
                status: 200,
                headers: {
                  "Content-Type":
                    resp.headers.get("Content-Type") ||
                    blob.type ||
                    "video/webm",
                  "Cache-Control": "public, max-age=31536000, immutable",
                },
              })
            );
          } catch {
            // ignore CacheStorage error
          }
        }
        if (blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          memoryObjectUrls.set(cleanUrl, objUrl);
          return objUrl;
        }
      }
    } catch {
      // ignore and return remote URL fallback
    } finally {
      inFlightObjectUrlFetches.delete(cleanUrl);
      if (db) {
        try {
          db.close();
        } catch {
          // ignore
        }
      }
    }

    return cleanUrl;
  })();

  inFlightObjectUrlFetches.set(cleanUrl, task);
  return task;
}
