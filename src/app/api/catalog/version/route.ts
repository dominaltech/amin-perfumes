import { NextRequest, NextResponse } from "next/server";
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

    const [{ data: prods }, { data: bans }, { data: settings }] =
      await Promise.all([
        sb
          .from("Product")
          .select("id, updatedAt, images, variants:Variant(id, pricePaise, mrpPaise, stock, updatedAt)")
          .eq("isActive", true)
          .order("id", { ascending: true }),
        sb
          .from("Banner")
          .select("id, image")
          .eq("isActive", true)
          .lte("startDate", nowIso)
          .gte("endDate", nowIso)
          .order("sortOrder", { ascending: true }),
        sb
          .from("ShopSettings")
          .select("updatedAt")
          .eq("id", "default")
          .maybeSingle(),
      ]);

    const urlSet = new Set<string>();
    const imageSigParts: string[] = [];
    const dataSigParts: string[] = [String(settings?.updatedAt ?? "")];

    for (const b of bans ?? []) {
      const img = String(b.image ?? "");
      if (img) urlSet.add(img);
      imageSigParts.push(`b:${b.id}:${img}`);
      dataSigParts.push(`b:${b.id}:${img}`);
    }
    for (const p of prods ?? []) {
      const imgs = Array.isArray(p.images) ? (p.images as string[]) : [];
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
      dataSigParts.push(`p:${p.id}:${p.updatedAt ?? ""}:${imgs.join(",")}:${vars}`);
    }

    const iv = fnv1aHex(imageSigParts.join("|"));
    const cv = fnv1aHex(dataSigParts.join("|"));
    const headers = {
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    };

    // Tiny-byte response (~38 bytes) when cached images match Supabase 1:1
    if (clientIv && clientIv === iv) {
      return NextResponse.json({ iv, cv, u: true }, { headers });
    }

    return NextResponse.json(
      {
        iv,
        cv,
        u: false,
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
