import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const sb = getSupabaseAdmin();

    await sb
      .from("Address")
      .update({ isDefault: false })
      .eq("customerId", customerId);
    await sb
      .from("Address")
      .update({ isDefault: true })
      .eq("id", id)
      .eq("customerId", customerId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to update default" },
      { status: 500 }
    );
  }
}

