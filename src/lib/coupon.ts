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

export function doesCouponMatchProduct(
  coupon:
    | Pick<Coupon, "applicableCategories" | "applicableProductIds">
    | null
    | undefined,
  product: Pick<Product, "id" | "category"> | null | undefined
): boolean {
  if (!coupon || !product) return false;
  const cats = Array.isArray(coupon.applicableCategories)
    ? coupon.applicableCategories
        .map((c) => String(c ?? "").trim().toLowerCase())
        .filter(Boolean)
    : [];
  const prodIds = Array.isArray(coupon.applicableProductIds)
    ? coupon.applicableProductIds
        .map((id) => String(id ?? "").trim())
        .filter(Boolean)
    : [];

  // Neither categories nor products selected => valid everywhere
  if (cats.length === 0 && prodIds.length === 0) return true;

  if (prodIds.length > 0 && prodIds.includes(product.id)) return true;

  const prodCat = String(product.category ?? "").trim().toLowerCase();
  if (cats.length > 0 && prodCat && cats.includes(prodCat)) return true;

  return false;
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

  const productMap = new Map(products.map((p) => [p.id, p]));
  const cats = Array.isArray(coupon.applicableCategories)
    ? coupon.applicableCategories.map((c) => String(c ?? "").trim()).filter(Boolean)
    : [];
  const prodIds = Array.isArray(coupon.applicableProductIds)
    ? coupon.applicableProductIds.map((id) => String(id ?? "").trim()).filter(Boolean)
    : [];
  const isRestricted = cats.length > 0 || prodIds.length > 0;

  let eligibleSubtotal = 0;
  for (const item of cart) {
    const prod = productMap.get(item.productId) ?? {
      id: item.productId,
      category: "",
    };
    if (!isRestricted || doesCouponMatchProduct(coupon, prod)) {
      eligibleSubtotal += Number(item.price) * Number(item.qty);
    }
  }

  if (isRestricted && eligibleSubtotal <= 0) {
    const label =
      cats.length > 0 && prodIds.length > 0
        ? `selected products or ${cats.join(", ")}`
        : cats.length > 0
        ? cats.join(", ")
        : "selected products only";
    return {
      eligible: false,
      discountAmount: 0,
      eligibleSubtotal: 0,
      reason: `Coupon ${coupon.code} is valid only on: ${label}`,
    };
  }

  const minOrder = Number(coupon.minOrder ?? 0);
  if (eligibleSubtotal < minOrder) {
    return {
      eligible: false,
      discountAmount: 0,
      eligibleSubtotal,
      reason: isRestricted
        ? `Add ₹${minOrder} of eligible items to use ${coupon.code}`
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
