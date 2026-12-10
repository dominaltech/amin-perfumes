import { getSupabaseAdmin } from "./supabase";

export const paiseToRupees = (paise: number | null | undefined): number =>
  Math.round((paise ?? 0) / 100);

export const rupeesToPaise = (rupees: number | null | undefined): number =>
  Math.round((rupees ?? 0) * 100);

export async function getPublicSettings() {
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("ShopSettings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (!data) {
    return {
      shopName: "AMIN Perfumes",
      tagline: "Artisanal Indian Oud, Pure Attars & Fine Fragrances",
      address: "42 Heritage Colaba Causeway, Near Taj Mahal Palace, Mumbai 400001",
      phone: "+91 98201 55410",
      email: "concierge@aminperfumes.in",
      gstin: "27AABCA8942K1Z5",
      invoiceFooter:
        "Thank you for choosing AMIN Perfumes. Pure concentrated attars & fine EDPs crafted in small batches.",
      deliveryCharge: 99,
      freeDeliveryAbove: 999,
      lowStockDefault: 8,
    };
  }

  return {
    shopName: data.shopName,
    tagline: data.tagline,
    address: data.address,
    phone: data.phone,
    email: data.email,
    gstin: data.gstin,
    invoiceFooter: data.invoiceFooter,
    deliveryCharge: paiseToRupees(data.deliveryChargePaise),
    freeDeliveryAbove: paiseToRupees(data.freeDeliveryPaise),
    lowStockDefault: data.lowStockDefault,
  };
}

export interface QuoteItemInput {
  variantId: string;
  qty: number;
}

export async function computeOrderQuote(
  items: QuoteItemInput[],
  couponCode?: string
) {
  if (!items || items.length === 0) {
    throw new Error("Order must contain at least one item");
  }

  const sb = getSupabaseAdmin();
  const variantIds = items.map((i) => i.variantId);
  const { data: variants, error } = await sb
    .from("Variant")
    .select('id, mlSize, pricePaise, stock, sku, product:Product(name, isActive)')
    .in("id", variantIds);

  if (error) throw new Error(error.message);

  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
  let subtotalPaise = 0;

  for (const reqItem of items) {
    const qty = Number(reqItem.qty);
    if (!Number.isInteger(qty) || qty < 1) {
      throw new Error("Invalid item quantity");
    }
    const v = variantMap.get(reqItem.variantId);
    const prod = Array.isArray(v?.product) ? v.product[0] : v?.product;
    if (!v || !prod?.isActive) {
      throw new Error("Selected perfume variant is unavailable");
    }
    if (v.stock < qty) {
      throw new Error(
        `Only ${v.stock} left for ${prod.name} (${v.mlSize})`
      );
    }
    subtotalPaise += v.pricePaise * qty;
  }

  let discountPaise = 0;
  let appliedCoupon: string | null = null;

  if (couponCode?.trim()) {
    const code = couponCode.trim().toUpperCase();
    const { data: coupon } = await sb
      .from("Coupon")
      .select("*")
      .eq("code", code)
      .maybeSingle();

    if (
      !coupon ||
      !coupon.isActive ||
      new Date(coupon.expiryDate).getTime() < Date.now()
    ) {
      throw new Error("Coupon code is invalid or expired");
    }
    if (subtotalPaise < rupeesToPaise(coupon.minOrder)) {
      throw new Error(
        `Minimum order of ₹${coupon.minOrder} required for ${code}`
      );
    }
    discountPaise =
      coupon.type === "PERCENT"
        ? Math.round((subtotalPaise * coupon.value) / 100)
        : Math.min(subtotalPaise, rupeesToPaise(coupon.value));
    appliedCoupon = coupon.code;
  }

  const settings = await getPublicSettings();
  const afterDiscount = Math.max(0, subtotalPaise - discountPaise);
  const deliveryPaise =
    afterDiscount >= rupeesToPaise(settings.freeDeliveryAbove)
      ? 0
      : rupeesToPaise(settings.deliveryCharge);
  const totalPaise = afterDiscount + deliveryPaise;

  return {
    subtotalPaise,
    discountPaise,
    deliveryPaise,
    totalPaise,
    appliedCoupon,
  };
}

const TIMELINE_ORDER = [
  { status: "PLACED", label: "Order Placed" },
  { status: "CONFIRMED", label: "Confirmed" },
  { status: "PACKED", label: "Packed" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "DELIVERED", label: "Delivered" },
] as const;

export function buildTimeline(status: string, createdAt: string) {
  if (status === "CANCELLED") {
    return [
      {
        status: "PLACED",
        label: "Order Placed",
        timestamp: createdAt,
        completed: true,
      },
      { status: "CANCELLED", label: "Cancelled", completed: true },
    ];
  }
  const idx = TIMELINE_ORDER.findIndex((s) => s.status === status);
  return TIMELINE_ORDER.map((step, i) => ({
    status: step.status,
    label: step.label,
    timestamp: i === 0 ? createdAt : undefined,
    completed: i <= idx,
  }));
}

export function serializeOrderRow(o: Record<string, unknown>) {
  const addr = (o.shippingAddress ?? {}) as Record<string, unknown>;
  const cust = o.customer as { name?: string; phone?: string } | null;
  const items = (o.items as Array<Record<string, unknown>> | null) ?? [];
  const createdAt = String(o.createdAt ?? new Date().toISOString());

  return {
    id: o.id,
    orderNo: o.orderNo,
    customerId: o.customerId,
    customerName: cust?.name ?? String(addr.recipientName ?? ""),
    customerPhone: cust?.phone ?? String(addr.phone ?? ""),
    items: items.map((it) => {
      const variant = it.variant as
        | { product?: { brand?: string; images?: string[] } }
        | undefined;
      return {
        productId: "",
        variantId: it.variantId,
        productName: it.productName,
        brand: variant?.product?.brand ?? "AMIN",
        image:
          variant?.product?.images?.[0] ?? "/images/prod-oud-elixir.webp",
        mlSize: it.mlSize,
        sku: it.sku,
        qty: it.qty,
        unitPrice: paiseToRupees(Number(it.unitPricePaise ?? 0)),
      };
    }),
    subtotal: paiseToRupees(Number(o.subtotalPaise ?? 0)),
    discount: paiseToRupees(Number(o.discountPaise ?? 0)),
    couponCode: o.couponCode ?? undefined,
    deliveryCharge: paiseToRupees(Number(o.deliveryPaise ?? 0)),
    total: paiseToRupees(Number(o.totalPaise ?? 0)),
    paymentStatus: o.paymentStatus,
    razorpayOrderId: o.razorpayOrderId ?? "",
    razorpayPaymentId: o.razorpayPaymentId ?? undefined,
    orderStatus: o.orderStatus,
    address: addr,
    createdAt,
    timeline: buildTimeline(String(o.orderStatus ?? "PLACED"), createdAt),
  };
}

