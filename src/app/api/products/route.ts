import { NextResponse } from "next/server";
import { normalizeCdnUrl, paiseToRupees } from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("Product")
      .select("*, variants:Variant(*)")
      .eq("isActive", true)
      .order("isFeatured", { ascending: false })
      .order("createdAt", { ascending: false });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    const mapped = (data ?? [])
      .filter((p) => (p as Record<string, unknown>).showOnWebsite !== false)
      .map((p) => {
      const variants = ((p.variants ?? []) as Array<Record<string, unknown>>)
        .slice()
        .sort((a, b) => Number(a.pricePaise ?? 0) - Number(b.pricePaise ?? 0));

      return {
        id: p.id,
        slug: p.slug,
        name: p.name,
        brand: p.brand,
        category: p.category,
        tags: p.tags ?? [],
        scentFamily: p.scentFamily,
        concentration: p.concentration,
        badge: p.badge ?? undefined,
        rating: p.rating ?? 4.8,
        reviewCount: p.reviewCount ?? 0,
        description: p.description,
        story: p.story ?? "",
        images: Array.isArray(p.images)
          ? (p.images as string[]).map((img) => normalizeCdnUrl(img))
          : [],
        topNotes: p.topNotes ?? [],
        heartNotes: p.heartNotes ?? [],
        baseNotes: p.baseNotes ?? [],
        longevity: p.longevity ?? "",
        sillage: p.sillage ?? "",
        isActive: p.isActive,
        isFeatured: p.isFeatured,
        isNewArrival: p.isNewArrival,
        isSingleVariant: Boolean(p.isSingleVariant),
        isDiscoverySet:
          Boolean(p.isDiscoverySet) ||
          String(p.slug ?? "").toLowerCase().startsWith("discovery-set") ||
          String(p.name ?? "").trim().toLowerCase() === "discovery set",
        showFreeDelivery:
          p.showFreeDelivery !== undefined && p.showFreeDelivery !== null
            ? Boolean(p.showFreeDelivery)
            : String(p.category ?? "").trim().toLowerCase() === "perfumes",
        variants: variants.map((v) => ({
          id: v.id,
          productId: v.productId,
          mlSize: v.mlSize,
          price: paiseToRupees(Number(v.pricePaise ?? 0)),
          mrp:
            v.mrpPaise != null ? paiseToRupees(Number(v.mrpPaise)) : undefined,
          stock: v.stock,
          sku: v.sku,
          lowStockThreshold: v.lowStockThreshold,
          weightGrams:
            v.weightGrams != null ? Number(v.weightGrams) : null,
          lengthCm: v.lengthCm != null ? Number(v.lengthCm) : null,
          breadthCm: v.breadthCm != null ? Number(v.breadthCm) : null,
          heightCm: v.heightCm != null ? Number(v.heightCm) : null,
        })),
      };
    });

    return NextResponse.json(mapped, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load products" },
      { status: 500 }
    );
  }
}

