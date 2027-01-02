import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("Coupon")
      .select("*")
      .eq("isActive", true)
      .order("createdAt", { ascending: false });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    const nowMs = Date.now();
    const active = (data ?? [])
      .filter((c) => new Date(c.expiryDate).getTime() >= nowMs)
      .map((c) => ({
        id: c.id,
        code: c.code,
        description: c.description ?? "",
        type: c.type,
        value: Number(c.value ?? 0),
        minOrder: Number(c.minOrder ?? 0),
        usageCount: Number(c.usageCount ?? 0),
        expiryDate: c.expiryDate,
        isActive: Boolean(c.isActive),
        applicableCategories: Array.isArray(c.applicableCategories)
          ? (c.applicableCategories as string[])
          : [],
        applicableProductIds: Array.isArray(c.applicableProductIds)
          ? (c.applicableProductIds as string[])
          : [],
      }));

    return NextResponse.json(active, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load coupons" },
      { status: 500 }
    );
  }
}

