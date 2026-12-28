import { NextResponse } from "next/server";
import { normalizeCdnUrl } from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sb = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    const { data, error } = await sb
      .from("Banner")
      .select("*")
      .eq("isActive", true)
      .lte("startDate", nowIso)
      .gte("endDate", nowIso)
      .order("sortOrder", { ascending: true });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
    return NextResponse.json(
      (data ?? []).map((b) => ({
        ...b,
        image: normalizeCdnUrl(b.image),
      })),
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load banners" },
      { status: 500 }
    );
  }
}

