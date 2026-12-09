import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as {
      label?: string;
      recipientName: string;
      phone: string;
      line1: string;
      line2?: string;
      city: string;
      state: string;
      pincode: string;
      isDefault?: boolean;
    };

    const sb = getSupabaseAdmin();
    const { count } = await sb
      .from("Address")
      .select("id", { count: "exact", head: true })
      .eq("customerId", customerId);

    const shouldBeDefault = Boolean(body.isDefault) || (count ?? 0) === 0;
    if (shouldBeDefault) {
      await sb
        .from("Address")
        .update({ isDefault: false })
        .eq("customerId", customerId);
    }

    const { data, error } = await sb
      .from("Address")
      .insert({
        customerId,
        label: body.label || "Home",
        recipientName: body.recipientName.trim(),
        phone: body.phone.trim(),
        line1: body.line1.trim(),
        line2: body.line2?.trim() || null,
        city: body.city.trim(),
        state: body.state.trim(),
        pincode: body.pincode.trim(),
        isDefault: shouldBeDefault,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to save address" },
      { status: 500 }
    );
  }
}

