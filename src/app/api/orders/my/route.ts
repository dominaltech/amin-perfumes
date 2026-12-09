import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { serializeOrderRow } from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("Order")
      .select(
        "*, customer:Customer(name, phone), items:OrderItem(*, variant:Variant(product:Product(brand, images)))"
      )
      .eq("customerId", customerId)
      .order("createdAt", { ascending: false });

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    return NextResponse.json(
      (data ?? []).map((row) =>
        serializeOrderRow(row as Record<string, unknown>)
      )
    );
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}

