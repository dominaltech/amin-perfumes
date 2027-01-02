import { NextRequest, NextResponse } from "next/server";
import { normalizeCdnUrl } from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export async function GET(req: NextRequest) {
  try {
    const sb = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    const clientIv = req.nextUrl.searchParams.get("iv") || "";
    const clientCv = req.nextUrl.searchParams.get("cv") || "";

    const [{ data: prods }, { data: bans }, { data: settings }, { data: coupons }] =
      await Promise.all([
        sb
          .from("Product")
          .select("id, updatedAt, images, showOnWebsite, variants:Variant(id, pricePaise, mrpPaise, stock, updatedAt)")
          .eq("isActive", true)
          .order("id", { ascending: true }),
        sb
          .from("Banner")
          .select("id, image, sortOrder")
          .eq("isActive", true)
          .lte("startDate", nowIso)
          .gte("endDate", nowIso)
          .order("sortOrder", { ascending: true }),
        sb
          .from("ShopSettings")
          .select("*")
          .eq("id", "default")
          .maybeSingle(),
        sb
          .from("Coupon")
          .select("*")
          .eq("isActive", true)
          .order("id", { ascending: true }),
      ]);

    const urlSet = new Set<string>();
    const imageSigParts: string[] = [];
    const dataSigParts: string[] = [String(settings?.updatedAt ?? "")];

    const promoVideoUrl = normalizeCdnUrl(
      (settings as { promoVideoUrl?: string | null } | null)?.promoVideoUrl
    );
    if (promoVideoUrl) {
      urlSet.add(promoVideoUrl);
    }
    imageSigParts.push(`pv:${promoVideoUrl}`);
    dataSigParts.push(`pv:${promoVideoUrl}`);

    const cats = Array.isArray((settings as { categoryConfig?: unknown[] } | null)?.categoryConfig)
      ? ((settings as { categoryConfig?: Array<{ slug?: string; imageUrl?: string; sortOrder?: number; isVisible?: boolean; label?: string }> }).categoryConfig ?? [])
      : [];
    for (const c of cats) {
      const cImg = normalizeCdnUrl(c.imageUrl);
      if (cImg) urlSet.add(cImg);
      imageSigParts.push(`c:${c.slug ?? ""}:${cImg}`);
      dataSigParts.push(`c:${c.slug ?? ""}:${c.label ?? ""}:${c.sortOrder ?? 0}:${c.isVisible ?? true}:${cImg}`);
    }

    for (const b of bans ?? []) {
      const img = normalizeCdnUrl(String(b.image ?? ""));
      if (img) urlSet.add(img);
      imageSigParts.push(`b:${b.id}:${img}`);
      dataSigParts.push(`b:${b.id}:${img}:${b.sortOrder ?? 0}`);
    }
    for (const p of prods ?? []) {
      const imgs = Array.isArray(p.images)
        ? (p.images as string[]).map((img) => normalizeCdnUrl(img))
        : [];
      for (const img of imgs) {
        if (img) urlSet.add(img);
      }
      const vars = Array.isArray(p.variants)
        ? (p.variants as Array<{
          id: string;
          pricePaise?: number;
          mrpPaise?: number | null;
          stock?: number;
          updatedAt?: string;
        }>)
          .map((v) => `${v.id}:${v.pricePaise ?? 0}:${v.mrpPaise ?? ""}:${v.stock ?? 0}:${v.updatedAt ?? ""}`)
          .join(";")
        : "";
      imageSigParts.push(`p:${p.id}:${imgs.join(",")}`);
      dataSigParts.push(`p:${p.id}:${(p as { showOnWebsite?: boolean }).showOnWebsite ?? true}:${p.updatedAt ?? ""}:${imgs.join(",")}:${vars}`);
    }
    for (const cp of coupons ?? []) {
      dataSigParts.push(
        `cp:${cp.id}:${cp.code}:${cp.type}:${cp.value}:${cp.minOrder}:${cp.expiryDate}:${JSON.stringify((cp as { applicableCategories?: unknown }).applicableCategories ?? [])}:${JSON.stringify((cp as { applicableProductIds?: unknown }).applicableProductIds ?? [])}`
      );
    }

    const iv = fnv1aHex(imageSigParts.join("|"));
    const cv = fnv1aHex(dataSigParts.join("|"));
    const headers = {
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    };

    if (clientIv && clientIv === iv && (!clientCv || clientCv === cv)) {
      return NextResponse.json(
        {
          iv,
          cv,
          u: true,
          promoVideoUrl: promoVideoUrl || null,
        },
        { headers }
      );
    }

    return NextResponse.json(
      {
        iv,
        cv,
        u: Boolean(clientIv && clientIv === iv),
        promoVideoUrl: promoVideoUrl || null,
        urls: Array.from(urlSet),
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Catalog version check failed",
      },
      { status: 500 }
    );
  }
}
