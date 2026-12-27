import { getSupabaseAdmin } from "./supabase";
import {
  checkShipprimeServiceability,
  computeParcelSpec,
  ComputedParcelSpec,
  getShipprimeRuntimeConfig,
  ShipprimeRateOption,
} from "./shipprime";

export const paiseToRupees = (paise: number | null | undefined): number =>
  Math.round((paise ?? 0) / 100);

export const rupeesToPaise = (rupees: number | null | undefined): number =>
  Math.round((rupees ?? 0) * 100);

export interface ShippingQuoteDetails {
  serviceable: boolean;
  deliveryRupees: number;
  courierName: string | null;
  zone: string | null;
  minDays: number | null;
  maxDays: number | null;
  estimatedDelivery: string | null;
  pinCity?: string | null;
  pinState?: string | null;
  rates: ShipprimeRateOption[];
  source: "free_threshold" | "shipprime_live" | "fallback_error" | "static";
  note?: string;
  parcel: ComputedParcelSpec;
}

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
      freeDeliveryAbove: 0,
      lowStockDefault: 8,
      shipprimeLiveRatesEnabled: true,
      shipprimeAutoCreateOrder: true,
      shipprimeAutoPack: false,
      shipprimePreferredTpls: ["XPRESSBEES", "DTDC", "SHADOWFAX", "DELHIVERY"],
      shipprimePickupPincode: "413001",
      shipprimeDefaultWeightGrams: 500,
      shipprimeDefaultLengthCm: 15,
      shipprimeDefaultBreadthCm: 10,
      shipprimeDefaultHeightCm: 8,
      codEnabled: true,
      prepaidDiscountPercent: 0,
      codExtraCharge: 0,
      codAdvanceAmount: 0,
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
    freeDeliveryAbove: 0,
    lowStockDefault: data.lowStockDefault,
    shipprimeLiveRatesEnabled:
      typeof data.shipprimeLiveRatesEnabled === "boolean"
        ? data.shipprimeLiveRatesEnabled
        : true,
    shipprimeAutoCreateOrder:
      typeof data.shipprimeAutoCreateOrder === "boolean"
        ? data.shipprimeAutoCreateOrder
        : true,
    shipprimeAutoPack:
      typeof data.shipprimeAutoPack === "boolean"
        ? data.shipprimeAutoPack
        : false,
    shipprimePreferredTpls: Array.isArray(data.shipprimePreferredTpls)
      ? (data.shipprimePreferredTpls as string[])
      : ["XPRESSBEES", "DTDC", "SHADOWFAX", "DELHIVERY"],
    shipprimePickupPincode: String(
      data.shipprimePickupPincode || data.shiprocketPickupPincode || "413001"
    ),
    shipprimeDefaultWeightGrams: Number(
      data.shipprimeDefaultWeightGrams ??
        (data.shiprocketDefaultWeightKg != null
          ? Number(data.shiprocketDefaultWeightKg) * 1000
          : 500)
    ),
    shipprimeDefaultLengthCm: Number(
      data.shipprimeDefaultLengthCm ?? data.shiprocketDefaultLengthCm ?? 15
    ),
    shipprimeDefaultBreadthCm: Number(
      data.shipprimeDefaultBreadthCm ?? data.shiprocketDefaultBreadthCm ?? 10
    ),
    shipprimeDefaultHeightCm: Number(
      data.shipprimeDefaultHeightCm ?? data.shiprocketDefaultHeightCm ?? 8
    ),
    codEnabled: typeof data.codEnabled === "boolean" ? data.codEnabled : true,
    prepaidDiscountPercent: Number(data.prepaidDiscountPercent ?? 0),
    codExtraCharge: paiseToRupees(Number(data.codExtraChargePaise ?? 0)),
    codAdvanceAmount: paiseToRupees(Number(data.codAdvanceAmountPaise ?? 0)),
  };
}

export interface QuoteItemInput {
  variantId: string;
  qty: number;
}

function formatExpectedDeliveryText(
  minDays: number | null,
  maxDays: number | null
): string | null {
  if (minDays == null || maxDays == null || minDays < 0 || maxDays < minDays) {
    return null;
  }
  const fmt = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Kolkata",
  });
  const now = Date.now();
  const minDate = fmt.format(new Date(now + minDays * 86400000));
  const maxDate = fmt.format(new Date(now + maxDays * 86400000));
  if (minDays === maxDays) {
    return `Expected delivery on ${minDate} (${minDays} days)`;
  }
  return `Expected delivery by ${minDate} – ${maxDate} (${minDays}–${maxDays} days)`;
}

export async function computeOrderQuote(
  items: QuoteItemInput[],
  couponCode?: string,
  options?: { pincode?: string; state?: string; checkServiceability?: boolean }
) {
  if (!items || items.length === 0) {
    throw new Error("Order must contain at least one item");
  }

  const sb = getSupabaseAdmin();
  const variantIds = items.map((i) => i.variantId);
  const [{ data: variants, error }, { data: rawSettings }] = await Promise.all([
    sb
      .from("Variant")
      .select("*, product:Product(name, isActive)")
      .in("id", variantIds),
    sb.from("ShopSettings").select("*").eq("id", "default").maybeSingle(),
  ]);

  if (error) throw new Error(error.message);

  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
  let subtotalPaise = 0;
  const parcelInputs: Array<{
    qty: number;
    weightGrams?: number | null;
    lengthCm?: number | null;
    breadthCm?: number | null;
    heightCm?: number | null;
  }> = [];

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
    parcelInputs.push({
      qty,
      weightGrams: v.weightGrams != null ? Number(v.weightGrams) : null,
      lengthCm: v.lengthCm != null ? Number(v.lengthCm) : null,
      breadthCm: v.breadthCm != null ? Number(v.breadthCm) : null,
      heightCm: v.heightCm != null ? Number(v.heightCm) : null,
    });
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

  const settings = rawSettings
    ? {
        deliveryCharge: paiseToRupees(rawSettings.deliveryChargePaise),
        freeDeliveryAbove: paiseToRupees(rawSettings.freeDeliveryPaise),
      }
    : { deliveryCharge: 99, freeDeliveryAbove: 999 };

  const spConfig = await getShipprimeRuntimeConfig(
    (rawSettings as Record<string, unknown> | null) ?? null
  );
  const parcel = computeParcelSpec(parcelInputs, spConfig);
  const afterDiscount = Math.max(0, subtotalPaise - discountPaise);
  const freeThresholdWaived = false;

  const cleanPin = (options?.pincode ?? "").replace(/\D/g, "").slice(0, 6);
  let deliveryPaise = freeThresholdWaived
    ? 0
    : rupeesToPaise(settings.deliveryCharge);

  let shippingQuote: ShippingQuoteDetails = {
    serviceable: true,
    deliveryRupees: paiseToRupees(deliveryPaise),
    courierName: null,
    zone: null,
    minDays: null,
    maxDays: null,
    estimatedDelivery: null,
    rates: [],
    source: freeThresholdWaived ? "free_threshold" : "static",
    parcel,
  };

  if (
    /^\d{6}$/.test(cleanPin) &&
    spConfig.configured &&
    ((spConfig.liveRatesEnabled && !freeThresholdWaived) ||
      options?.checkServiceability)
  ) {
    try {
      const svc = await checkShipprimeServiceability({
        pickupPincode: spConfig.pickupAddress.pincode,
        deliveryPincode: cleanPin,
        expectedState: options?.state,
        weightGrams: parcel.weightGrams,
        preferredTpls: spConfig.preferredTpls,
      });

      if (!svc.serviceable) {
        throw new Error(
          svc.invalidReason || `Delivery is not available to pincode ${cleanPin}.`
        );
      }

      const estText = formatExpectedDeliveryText(svc.minDays, svc.maxDays);

      if (freeThresholdWaived) {
        deliveryPaise = 0;
        shippingQuote = {
          serviceable: true,
          deliveryRupees: 0,
          courierName: svc.selectedRate?.courier ?? "Standard Delivery",
          zone: svc.zone || null,
          minDays: svc.minDays,
          maxDays: svc.maxDays,
          estimatedDelivery: estText,
          pinCity: svc.pinCity ?? null,
          pinState: svc.pinState ?? null,
          rates: svc.rates,
          source: "free_threshold",
          parcel,
        };
      } else if (spConfig.liveRatesEnabled && svc.selectedRate) {
        const liveRupees = Math.max(0, Math.round(svc.selectedRate.totalCharge));
        deliveryPaise = rupeesToPaise(liveRupees);
        shippingQuote = {
          serviceable: true,
          deliveryRupees: liveRupees,
          courierName: svc.selectedRate.courier,
          zone: svc.zone || null,
          minDays: svc.minDays,
          maxDays: svc.maxDays,
          estimatedDelivery: estText,
          pinCity: svc.pinCity ?? null,
          pinState: svc.pinState ?? null,
          rates: svc.rates,
          source: "shipprime_live",
          parcel,
        };
      } else {
        deliveryPaise = rupeesToPaise(settings.deliveryCharge);
        shippingQuote = {
          serviceable: true,
          deliveryRupees: settings.deliveryCharge,
          courierName: svc.selectedRate?.courier ?? null,
          zone: svc.zone || null,
          minDays: svc.minDays,
          maxDays: svc.maxDays,
          estimatedDelivery: estText,
          pinCity: svc.pinCity ?? null,
          pinState: svc.pinState ?? null,
          rates: svc.rates,
          source: "static",
          parcel,
        };
      }
    } catch (svcErr) {
      const msg =
        svcErr instanceof Error ? svcErr.message : "Serviceability check failed";
      if (
        msg.startsWith("Delivery is not available to pincode") ||
        msg.startsWith("Pincode ") ||
        msg.startsWith("Valid 6-digit")
      ) {
        throw svcErr;
      }
      deliveryPaise = freeThresholdWaived
        ? 0
        : rupeesToPaise(settings.deliveryCharge);
      shippingQuote = {
        serviceable: true,
        deliveryRupees: paiseToRupees(deliveryPaise),
        courierName: null,
        zone: null,
        minDays: null,
        maxDays: null,
        estimatedDelivery: null,
        rates: [],
        source: freeThresholdWaived ? "free_threshold" : "fallback_error",
        note: "Live courier rate temporarily unavailable; standard rate applied.",
        parcel,
      };
    }
  }

  const totalPaise = afterDiscount + deliveryPaise;

  return {
    subtotalPaise,
    discountPaise,
    deliveryPaise,
    totalPaise,
    appliedCoupon,
    parcel,
    shippingQuote,
  };
}

const TIMELINE_ORDER = [
  { status: "PLACED", label: "Order Placed" },
  { status: "CONFIRMED", label: "Confirmed" },
  { status: "PACKED", label: "Packed" },
  { status: "SHIPPED", label: "Shipped" },
  { status: "DELIVERED", label: "Delivered" },
] as const;

export function buildTimeline(
  status: string,
  createdAt: string,
  extras?: {
    courierName?: string | null;
    awbCode?: string | null;
    shipprimeStatus?: string | null;
  }
) {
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
  return TIMELINE_ORDER.map((step, i) => {
    let note: string | undefined;
    if (step.status === "PACKED" && extras?.awbCode) {
      note = `AWB ${extras.awbCode}${
        extras.courierName ? ` • ${extras.courierName}` : ""
      }`;
    } else if (step.status === "SHIPPED" && extras?.shipprimeStatus && i <= idx) {
      note = extras.shipprimeStatus;
    }
    return {
      status: step.status,
      label: step.label,
      timestamp: i === 0 ? createdAt : undefined,
      note,
      completed: i <= idx,
    };
  });
}

export function serializeOrderRow(o: Record<string, unknown>) {
  const addr = (o.shippingAddress ?? {}) as Record<string, unknown>;
  const cust = o.customer as { name?: string; phone?: string } | null;
  const items = (o.items as Array<Record<string, unknown>> | null) ?? [];
  const createdAt = String(o.createdAt ?? new Date().toISOString());
  const trackingEvents = Array.isArray(o.trackingEvents)
    ? (o.trackingEvents as Array<{
        date: string;
        status: string;
        activity: string;
        location: string;
      }>)
    : [];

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
        image: variant?.product?.images?.[0] ?? "",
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
    shippingProvider: o.shippingProvider ? String(o.shippingProvider) : "SHIPPRIME",
    shipprimeOrderId:
      o.shipprimeOrderId != null ? Number(o.shipprimeOrderId) : null,
    awbCode: o.awbCode ? String(o.awbCode) : null,
    courierName: o.courierName ? String(o.courierName) : null,
    shipprimeStatus: o.shipprimeStatus ? String(o.shipprimeStatus) : null,
    shipprimeZone: o.shipprimeZone ? String(o.shipprimeZone) : null,
    estimatedDelivery: o.estimatedDelivery ? String(o.estimatedDelivery) : null,
    trackingUrl: o.trackingUrl ? String(o.trackingUrl) : null,
    trackingEvents,
    timeline: buildTimeline(String(o.orderStatus ?? "PLACED"), createdAt, {
      courierName: o.courierName ? String(o.courierName) : null,
      awbCode: o.awbCode ? String(o.awbCode) : null,
      shipprimeStatus: o.shipprimeStatus ? String(o.shipprimeStatus) : null,
    }),
  };
}
