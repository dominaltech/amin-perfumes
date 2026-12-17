import type { MetadataRoute } from "next";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://aminperfumes.in";
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/products`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  try {
    const sb = getSupabaseAdmin();
    const { data } = await sb
      .from("Product")
      .select("slug, updatedAt")
      .eq("isActive", true);

    for (const p of data ?? []) {
      if (!p.slug) continue;
      entries.push({
        url: `${baseUrl}/products/${encodeURIComponent(p.slug)}`,
        lastModified: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  } catch {
    // Fallback safely to static storefront URLs
  }

  return entries;
}

