import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const { code, subtotal, items } = (await req.json()) as {
      code?: string;
      subtotal?: number;
      items?: Array<{ variantId?: string; productId?: string; qty: number }>;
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

    const applicableCategories = Array.isArray(coupon.applicableCategories)
      ? (coupon.applicableCategories as string[])
          .map((c) => String(c ?? "").trim())
          .filter(Boolean)
      : [];
    const applicableProductIds = Array.isArray(coupon.applicableProductIds)
      ? (coupon.applicableProductIds as string[])
          .map((id) => String(id ?? "").trim())
          .filter(Boolean)
      : [];

    const allowedCatsLower = new Set(
      applicableCategories.map((c) => c.toLowerCase())
    );
    const allowedProdIds = new Set(applicableProductIds);
    const isRestricted = allowedCatsLower.size > 0 || allowedProdIds.size > 0;

    let eligibleSubtotal = Number(subtotal ?? 0);

    if (Array.isArray(items) && items.length > 0) {
      const variantIds = Array.from(
        new Set(items.map((i) => i.variantId).filter(Boolean) as string[])
      );
      if (variantIds.length > 0) {
        const { data: variants } = await sb
          .from("Variant")
          .select("id, productId, pricePaise, product:Product(id, category)")
          .in("id", variantIds);
        const variantMap = new Map(
          (variants ?? []).map((v) => [v.id as string, v])
        );

        eligibleSubtotal = 0;
        for (const item of items) {
          if (!item.variantId) continue;
          const v = variantMap.get(item.variantId);
          if (!v) continue;
          const prod = (Array.isArray(v.product) ? v.product[0] : v.product) as
            | { id?: string; category?: string }
            | undefined;
          const prodId = String(v.productId ?? prod?.id ?? "");
          const catLower = String(prod?.category ?? "")
            .trim()
            .toLowerCase();
          const matchesProduct = Boolean(prodId && allowedProdIds.has(prodId));
          const matchesCategory = Boolean(catLower && allowedCatsLower.has(catLower));

          if (!isRestricted || matchesProduct || matchesCategory) {
            const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
            eligibleSubtotal += Math.round(Number(v.pricePaise ?? 0) / 100) * qty;
          }
        }
      }
    }

    if (isRestricted && eligibleSubtotal <= 0) {
      const targetLabel =
        applicableCategories.length > 0 && applicableProductIds.length > 0
          ? `selected products or ${applicableCategories.join(", ")}`
          : applicableCategories.length > 0
          ? applicableCategories.join(", ")
          : "selected products only";
      return NextResponse.json(
        {
          message: `Coupon ${cleanCode} is valid only on: ${targetLabel}`,
        },
        { status: 400 }
      );
    }

    if (eligibleSubtotal < Number(coupon.minOrder ?? 0)) {
      return NextResponse.json(
        {
          message: isRestricted
            ? `Minimum ₹${coupon.minOrder} of eligible items required for ${cleanCode}`
            : `Minimum order of ₹${coupon.minOrder} required for ${cleanCode}`,
        },
        { status: 400 }
      );
    }

    const discountAmount =
      coupon.type === "PERCENT"
        ? Math.round((eligibleSubtotal * Number(coupon.value)) / 100)
        : Math.min(eligibleSubtotal, Number(coupon.value));

    return NextResponse.json({
      valid: true,
      coupon: {
        ...coupon,
        applicableCategories,
        applicableProductIds,
      },
      discountAmount,
      eligibleSubtotal,
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to validate coupon" },
      { status: 400 }
    );
  }
}
