import { Coupon, Product } from "./types";

export interface CouponCartItem {
  productId: string;
  price: number;
  qty: number;
}

export function doesCouponMatchCategory(
  coupon: Pick<Coupon, "applicableCategories"> | null | undefined,
  category: string | null | undefined
): boolean {
  const cats = Array.isArray(coupon?.applicableCategories)
    ? coupon.applicableCategories
        .map((c) => String(c ?? "").trim().toLowerCase())
        .filter(Boolean)
    : [];
  if (cats.length === 0) return true;
  const prodCat = String(category ?? "").trim().toLowerCase();
  return Boolean(prodCat && cats.includes(prodCat));
}

export function computeCouponEligibility(
  coupon: Coupon | null | undefined,
  cart: CouponCartItem[],
  products: Product[]
): {
  eligible: boolean;
  discountAmount: number;
  eligibleSubtotal: number;
  reason?: string;
} {
  if (!coupon || cart.length === 0) {
    return { eligible: false, discountAmount: 0, eligibleSubtotal: 0 };
  }

  const productCatMap = new Map(
    products.map((p) => [p.id, String(p.category ?? "").trim()])
  );

  const cats = Array.isArray(coupon.applicableCategories)
    ? coupon.applicableCategories.map((c) => String(c ?? "").trim()).filter(Boolean)
    : [];

  let eligibleSubtotal = 0;
  for (const item of cart) {
    const prodCat = productCatMap.get(item.productId) ?? "";
    if (cats.length === 0 || doesCouponMatchCategory(coupon, prodCat)) {
      eligibleSubtotal += Number(item.price) * Number(item.qty);
    }
  }

  if (cats.length > 0 && eligibleSubtotal <= 0) {
    return {
      eligible: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      reason: `Coupon ${coupon.code} is valid only on: ${cats.join(", ")}`,
    };
  }

  const minOrder = Number(coupon.minOrder ?? 0);
  if (eligibleSubtotal < minOrder) {
    return {
      eligible: false,
      discountAmount: 0,
      eligibleSubtotal,
      reason:
        cats.length > 0
          ? `Add ₹${minOrder} of ${cats.join(" / ")} items to use ${coupon.code}`
          : `Minimum order of ₹${minOrder} required for ${coupon.code}`,
    };
  }

  const discountAmount =
    coupon.type === "PERCENT"
      ? Math.round((eligibleSubtotal * Number(coupon.value ?? 0)) / 100)
      : Math.min(eligibleSubtotal, Number(coupon.value ?? 0));

  return {
    eligible: discountAmount > 0,
    discountAmount: Math.max(0, discountAmount),
    eligibleSubtotal,
  };
}

