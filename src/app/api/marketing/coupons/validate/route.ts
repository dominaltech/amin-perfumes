import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal } = (await req.json()) as {
      code?: string;
      subtotal?: number;
    };
    const cleanCode = (code ?? "").trim().toUpperCase();
    if (!cleanCode) {
      return NextResponse.json(
        { message: "Coupon code is required" },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data: coupon, error } = await sb
      .from("Coupon")
      .select("*")
      .eq("code", cleanCode)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
    if (
      !coupon ||
      !coupon.isActive ||
      new Date(coupon.expiryDate).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { message: "Invalid or expired coupon code" },
        { status: 400 }
      );
    }
    const orderSub = Number(subtotal ?? 0);
    if (orderSub < Number(coupon.minOrder ?? 0)) {
      return NextResponse.json(
        { message: `Minimum order of ₹${coupon.minOrder} required for ${cleanCode}` },
        { status: 400 }
      );
    }

    const discountAmount =
      coupon.type === "PERCENT"
        ? Math.round((orderSub * Number(coupon.value)) / 100)
        : Math.min(orderSub, Number(coupon.value));

    return NextResponse.json({ valid: true, coupon, discountAmount });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to validate coupon" },
      { status: 400 }
    );
  }
}

