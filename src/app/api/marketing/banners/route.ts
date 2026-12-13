import { NextResponse } from "next/server";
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
    return NextResponse.json(data ?? [], {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load banners" },
      { status: 500 }
    );
  }
}

