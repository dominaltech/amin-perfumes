import { getSupabaseAdmin } from "./supabase";
import {
  checkShipprimeServiceability,
  computeParcelSpec,
  ComputedParcelSpec,
  getShipprimeRuntimeConfig,
  ShipprimeRateOption,
} from "./shipprime";
import { CategoryConfigItem } from "@/lib/types";

export const CDN_BASE_URL = (
  process.env.NEXT_PUBLIC_CDN_BASE_URL || "https://cdn.aminperfumes.in"
).replace(/\/$/, "");

export function normalizeCdnUrl(url: string | null | undefined): string {
  const raw = String(url ?? "").trim();
  if (!raw) return "";
  const supaPrefix = "/storage/v1/object/public/amin-media/";
  const idx = raw.indexOf(supaPrefix);
  if (idx !== -1 && raw.includes(".supabase.co/storage/v1/object/public/amin-media/")) {
    return `${CDN_BASE_URL}/amin-media/${raw.slice(idx + supaPrefix.length)}`;
  }
  return raw;
}

export const DEFAULT_CATEGORY_CONFIG: CategoryConfigItem[] = [
  { slug: "Oud", label: "Oud Series", subtitle: "Aged Assam & Cambodi Agarwood", imageUrl: "", sortOrder: 1, isVisible: true },
  { slug: "Attar", label: "Pure Attar", subtitle: "Concentrated Perfume Oils", imageUrl: "", sortOrder: 2, isVisible: true },
  { slug: "Men", label: "Men", subtitle: "Woody, Marine & Spicy EDPs", imageUrl: "", sortOrder: 3, isVisible: true },
  { slug: "Women", label: "Women", subtitle: "Saffron, Rose & Floral Extraits", imageUrl: "", sortOrder: 4, isVisible: true },
  { slug: "Perfumes", label: "Perfumes", subtitle: "Signature Luxury Eau de Parfums", imageUrl: "", sortOrder: 5, isVisible: true },
  { slug: "Bakhoor", label: "Bakhoor", subtitle: "Home Incense & Brass Burners", imageUrl: "", sortOrder: 6, isVisible: true },
  { slug: "Gift Sets", label: "Gift Sets", subtitle: "Velvet Coffrets & Discovery Boxes", imageUrl: "", sortOrder: 7, isVisible: true },
  { slug: "Items", label: "Items", subtitle: "Standalone Luxury Essentials", imageUrl: "", sortOrder: 8, isVisible: true },
  { slug: "Accessories", label: "Accessories", subtitle: "Atomizers & Crystal Flacons", imageUrl: "", sortOrder: 9, isVisible: true },
];

export async function saveCustomerAddressIfNew(
  customerId: string,
  addr: {
    label?: string;
    recipientName?: string;
    phone?: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  }
) {
  const sb = getSupabaseAdmin();
  const { data: existingAddrs } = await sb
    .from("Address")
    .select("id, line1, pincode")
    .eq("customerId", customerId);

  const normalizedLine1 = String(addr.line1 ?? "").trim().toLowerCase();
  const normalizedPin = String(addr.pincode ?? "").trim();
  const matchedAddr = (existingAddrs ?? []).find(
    (a) =>
      String(a.line1 || "").trim().toLowerCase() === normalizedLine1 &&
      String(a.pincode || "").trim() === normalizedPin
  );

  await sb
    .from("Address")
    .update({ isDefault: false })
    .eq("customerId", customerId);

  if (matchedAddr) {
    await sb
      .from("Address")
      .update({
        recipientName: String(addr.recipientName || "").trim(),
        phone: String(addr.phone || "").replace(/\D/g, "").slice(-10),
        line2: addr.line2 ? String(addr.line2).trim() : null,
        city: String(addr.city || "").trim(),
        state: String(addr.state || "").trim(),
        isDefault: true,
      })
      .eq("id", matchedAddr.id);
  } else {
    await sb.from("Address").insert({
      customerId,
      label: String(addr.label || "Home"),
      recipientName: String(addr.recipientName || "").trim(),
      phone: String(addr.phone || "").replace(/\D/g, "").slice(-10),
      line1: String(addr.line1 || "").trim(),
      line2: addr.line2 ? String(addr.line2).trim() : null,
      city: String(addr.city || "").trim(),
      state: String(addr.state || "").trim(),
      pincode: normalizedPin,
      isDefault: true,
    });
  }

  if (addr.recipientName?.trim()) {
    await sb
      .from("Customer")
      .update({ name: addr.recipientName.trim() })
      .eq("id", customerId)
      .in("name", ["Customer", "customer", ""]);
  }
}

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
  source:
    | "free_delivery_india"
    | "free_threshold"
    | "shipprime_live"
    | "fallback_error"
    | "static";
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
      email: "support@aminperfumes.in",
      gstin: "27AABCA8942K1Z5",
      invoiceFooter:
        "Thank you for choosing AMIN Perfumes. Pure concentrated attars & fine EDPs crafted in small batches.",
      deliveryCharge: 99,
      freeDeliveryAbove: 999,
      lowStockDefault: 8,
      shipprimeLiveRatesEnabled: false,
      shipprimeAutoCreateOrder: true,
      shipprimeAutoPack: false,
      shipprimePreferredTpls: ["XPRESSBEES", "DTDC", "SHADOWFAX", "DELHIVERY"],
      shipprimePickupPincode: "413001",
      shipprimeDefaultWeightGrams: 500,
      shipprimeDefaultLengthCm: 15,
      shipprimeDefaultBreadthCm: 10,
      shipprimeDefaultHeightCm: 8,
      codEnabled: true,
      prepaidDiscountType: "PERCENT" as const,
      prepaidDiscountPercent: 0,
      prepaidDiscountFlat: 0,
      codExtraCharge: 0,
      codAdvanceAmount: 0,
      categoryConfig: DEFAULT_CATEGORY_CONFIG,
      promoVideoUrl: null,
      promoVideoTitle: "",
      promoVideoSubtitle: "",
      promoVideoLink: "/products",
      discoveryRewardEnabled: true,
      discoveryRewardType: "FLAT" as const,
      discoveryRewardValue: 499,
    };
  }

  const rawCategories = Array.isArray(data.categoryConfig)
    ? (data.categoryConfig as CategoryConfigItem[])
    : [];
  const categoryConfig = (
    rawCategories.length > 0 ? rawCategories : DEFAULT_CATEGORY_CONFIG
  )
    .map((c, idx) => ({
      slug: String(c.slug ?? ""),
      label: String(c.label ?? c.slug ?? ""),
      subtitle: c.subtitle ? String(c.subtitle) : "",
      imageUrl: normalizeCdnUrl(c.imageUrl),
      sortOrder: Number(c.sortOrder ?? idx + 1),
      isVisible: c.isVisible !== false,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    shopName: data.shopName,
    tagline: data.tagline,
    address: data.address,
    phone: data.phone,
    email:
      !data.email ||
      ["concierge@aminperfumes.in", "aminperfumesin@gmail.com"].includes(
        String(data.email).trim().toLowerCase()
      )
        ? "support@aminperfumes.in"
        : data.email,
    gstin: data.gstin,
    invoiceFooter: data.invoiceFooter,
    deliveryCharge: paiseToRupees(Number(data.deliveryChargePaise ?? 0)),
    freeDeliveryAbove: paiseToRupees(Number(data.freeDeliveryPaise ?? 0)),
    lowStockDefault: data.lowStockDefault,
    shipprimeLiveRatesEnabled: false,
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
    prepaidDiscountType:
      String(data.prepaidDiscountType ?? "PERCENT").toUpperCase() === "FLAT"
        ? ("FLAT" as const)
        : ("PERCENT" as const),
    prepaidDiscountPercent: Number(data.prepaidDiscountPercent ?? 0),
    prepaidDiscountFlat: paiseToRupees(
      Number(data.prepaidDiscountFlatPaise ?? 0)
    ),
    codExtraCharge: paiseToRupees(Number(data.codExtraChargePaise ?? 0)),
    codAdvanceAmount: paiseToRupees(Number(data.codAdvanceAmountPaise ?? 0)),
    categoryConfig,
    promoVideoUrl: data.promoVideoUrl
      ? normalizeCdnUrl(String(data.promoVideoUrl))
      : null,
    promoVideoTitle: String(data.promoVideoTitle ?? ""),
    promoVideoSubtitle: (() => {
      const raw = String(data.promoVideoSubtitle ?? "").trim();
      if (
        raw ===
          "Concentrated extraits, pure attars & signature scents aged to perfection." ||
        raw ===
          "Crafted in Solapur with heritage Kannauj distillations and aged Assam Oud."
      ) {
        return "";
      }
      return raw;
    })(),
    promoVideoLink: String(data.promoVideoLink ?? "/products"),
    discoveryRewardEnabled:
      typeof data.discoveryRewardEnabled === "boolean"
        ? data.discoveryRewardEnabled
        : true,
    discoveryRewardType:
      String(data.discoveryRewardType ?? "FLAT").toUpperCase() === "PERCENT"
        ? ("PERCENT" as const)
        : ("FLAT" as const),
    discoveryRewardValue: Math.max(
      0,
      Number(data.discoveryRewardValue ?? 499)
    ),
  };
}

export function isDiscoverySetProduct(p: {
  isDiscoverySet?: boolean | null;
  slug?: string | null;
  name?: string | null;
} | null | undefined): boolean {
  if (!p) return false;
  if (p.isDiscoverySet) return true;
  const slug = String(p.slug ?? "").trim().toLowerCase();
  const name = String(p.name ?? "").trim().toLowerCase();
  return slug.startsWith("discovery-set") || name === "discovery set";
}

export async function syncCustomerDiscoveryRewardOnOrder(params: {
  customerId: string;
  orderId: string;
  purchasedHasDiscoverySet: boolean;
  redeemedDiscoveryDiscountPaise: number;
}) {
  const sb = getSupabaseAdmin();
  const nowIso = new Date().toISOString();

  if (params.redeemedDiscoveryDiscountPaise > 0) {
    await sb
      .from("Order")
      .update({ discoveryDiscountPaise: params.redeemedDiscoveryDiscountPaise })
      .eq("id", params.orderId);

    await sb
      .from("Customer")
      .update({
        discoveryRewardRedeemed: true,
        discoveryRewardRedeemedOrderId: params.orderId,
        discoveryRewardRedeemedAt: nowIso,
        updatedAt: nowIso,
      })
      .eq("id", params.customerId)
      .eq("discoveryRewardRedeemed", false);
  }

  if (params.purchasedHasDiscoverySet) {
    const { data: cust } = await sb
      .from("Customer")
      .select("discoveryRewardUnlocked, discoveryRewardRedeemed")
      .eq("id", params.customerId)
      .maybeSingle();

    if (cust && !cust.discoveryRewardRedeemed && !cust.discoveryRewardUnlocked) {
      await sb
        .from("Customer")
        .update({
          discoveryRewardUnlocked: true,
          discoveryRewardSourceOrderId: params.orderId,
          discoveryRewardUnlockedAt: nowIso,
          updatedAt: nowIso,
        })
        .eq("id", params.customerId);
    }
  }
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
  options?: {
    pincode?: string;
    state?: string;
    checkServiceability?: boolean;
    customerId?: string;
    paymentMode?: "PREPAID" | "COD";
  }
) {
  if (!items || items.length === 0) {
    throw new Error("Order must contain at least one item");
  }

  const sb = getSupabaseAdmin();
  const variantIds = items.map((i) => i.variantId);
  const [{ data: variants, error }, { data: rawSettings }] = await Promise.all([
    sb
      .from("Variant")
      .select("*, product:Product(*)")
      .in("id", variantIds),
    sb.from("ShopSettings").select("*").eq("id", "default").maybeSingle(),
  ]);

  if (error) throw new Error(error.message);

  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
  let subtotalPaise = 0;
  let eligiblePerfumeSubtotalPaise = 0;
  let purchasedHasDiscoverySet = false;
  const lineEntries: Array<{ productId: string; category: string; linePaise: number }> = [];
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
    const prod = (Array.isArray(v?.product) ? v.product[0] : v?.product) as
      | {
          name?: string;
          slug?: string;
          category?: string;
          isActive?: boolean;
          showOnWebsite?: boolean;
          isDiscoverySet?: boolean;
        }
      | undefined;
    if (!v || !prod?.isActive || prod.showOnWebsite === false) {
      throw new Error("Selected perfume variant is unavailable");
    }
    if (v.stock < qty) {
      throw new Error(
        `Only ${v.stock} left for ${prod.name} (${v.mlSize})`
      );
    }
    const linePaise = v.pricePaise * qty;
    const prodCategory = String(prod.category ?? "").trim();
    subtotalPaise += linePaise;
    lineEntries.push({
      productId: String(v.productId ?? ""),
      category: prodCategory,
      linePaise,
    });
    if (isDiscoverySetProduct(prod)) {
      purchasedHasDiscoverySet = true;
    } else if (prodCategory.toLowerCase() === "perfumes") {
      eligiblePerfumeSubtotalPaise += linePaise;
    }
    parcelInputs.push({
      qty,
      weightGrams: v.weightGrams != null ? Number(v.weightGrams) : null,
      lengthCm: v.lengthCm != null ? Number(v.lengthCm) : null,
      breadthCm: v.breadthCm != null ? Number(v.breadthCm) : null,
      heightCm: v.heightCm != null ? Number(v.heightCm) : null,
    });
  }

  let couponDiscountPaise = 0;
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

    const applicableCats = Array.isArray(coupon.applicableCategories)
      ? (coupon.applicableCategories as string[])
          .map((c) => String(c ?? "").trim())
          .filter(Boolean)
      : [];
    const applicableProdIds = Array.isArray(coupon.applicableProductIds)
      ? (coupon.applicableProductIds as string[])
          .map((id) => String(id ?? "").trim())
          .filter(Boolean)
      : [];
    const allowedCatsLower = new Set(
      applicableCats.map((c) => c.toLowerCase())
    );
    const allowedProdIds = new Set(applicableProdIds);
    const isRestricted = allowedCatsLower.size > 0 || allowedProdIds.size > 0;

    const eligibleCouponSubtotalPaise = !isRestricted
      ? subtotalPaise
      : lineEntries
          .filter(
            (le) =>
              allowedProdIds.has(le.productId) ||
              allowedCatsLower.has(le.category.toLowerCase())
          )
          .reduce((sum, le) => sum + le.linePaise, 0);

    if (isRestricted && eligibleCouponSubtotalPaise <= 0) {
      const targetLabel =
        applicableCats.length > 0 && applicableProdIds.length > 0
          ? `selected products or ${applicableCats.join(", ")}`
          : applicableCats.length > 0
          ? applicableCats.join(", ")
          : "selected products only";
      throw new Error(`Coupon ${code} is valid only on: ${targetLabel}`);
    }

    if (eligibleCouponSubtotalPaise < rupeesToPaise(coupon.minOrder)) {
      throw new Error(
        isRestricted
          ? `Minimum ₹${coupon.minOrder} of eligible items required for ${code}`
          : `Minimum order of ₹${coupon.minOrder} required for ${code}`
      );
    }
    couponDiscountPaise =
      coupon.type === "PERCENT"
        ? Math.round((eligibleCouponSubtotalPaise * coupon.value) / 100)
        : Math.min(eligibleCouponSubtotalPaise, rupeesToPaise(coupon.value));
    appliedCoupon = coupon.code;
  }

  const rewardEnabled =
    rawSettings && typeof rawSettings.discoveryRewardEnabled === "boolean"
      ? rawSettings.discoveryRewardEnabled
      : true;
  const rewardType =
    String(rawSettings?.discoveryRewardType ?? "FLAT").toUpperCase() === "PERCENT"
      ? "PERCENT"
      : "FLAT";
  const rewardValue = Math.max(0, Number(rawSettings?.discoveryRewardValue ?? 499));

  let discoveryDiscountPaise = 0;
  if (
    rewardEnabled &&
    rewardValue > 0 &&
    options?.customerId &&
    eligiblePerfumeSubtotalPaise > 0
  ) {
    const { data: cust } = await sb
      .from("Customer")
      .select(
        "discoveryRewardUnlocked, discoveryRewardRedeemed, discoveryRewardUnlockedAt"
      )
      .eq("id", options.customerId)
      .maybeSingle();

    const unlockedAtMs = cust?.discoveryRewardUnlockedAt
      ? new Date(String(cust.discoveryRewardUnlockedAt)).getTime()
      : NaN;
    const within30Days =
      !Number.isFinite(unlockedAtMs) ||
      Date.now() - unlockedAtMs <= 30 * 24 * 60 * 60 * 1000;

    if (cust?.discoveryRewardUnlocked && !cust?.discoveryRewardRedeemed && within30Days) {
      const rawRewardPaise =
        rewardType === "PERCENT"
          ? Math.round((eligiblePerfumeSubtotalPaise * Math.min(100, rewardValue)) / 100)
          : rupeesToPaise(rewardValue);

      const remainingAfterCoupon = Math.max(0, subtotalPaise - couponDiscountPaise);
      discoveryDiscountPaise = Math.min(
        rawRewardPaise,
        eligiblePerfumeSubtotalPaise,
        remainingAfterCoupon
      );
    }
  }

  let prepaidDiscountPaise = 0;
  if (options?.paymentMode === "PREPAID") {
    const prepaidType =
      String(rawSettings?.prepaidDiscountType ?? "PERCENT").toUpperCase() === "FLAT"
        ? "FLAT"
        : "PERCENT";
    const prepaidPct = Math.max(
      0,
      Number(rawSettings?.prepaidDiscountPercent ?? 0)
    );
    const prepaidFlatPaise = Math.max(
      0,
      Number(rawSettings?.prepaidDiscountFlatPaise ?? 0)
    );
    const rawPrepaidPaise =
      prepaidType === "FLAT"
        ? prepaidFlatPaise
        : prepaidPct > 0
        ? Math.round((subtotalPaise * prepaidPct) / 100)
        : 0;
    if (rawPrepaidPaise > 0) {
      const remainingAfterRewards = Math.max(
        0,
        subtotalPaise - couponDiscountPaise - discoveryDiscountPaise
      );
      prepaidDiscountPaise = Math.min(rawPrepaidPaise, remainingAfterRewards);
    }
  }

  const discountPaise =
    couponDiscountPaise + discoveryDiscountPaise + prepaidDiscountPaise;

  const spConfig = await getShipprimeRuntimeConfig(
    (rawSettings as Record<string, unknown> | null) ?? null
  );
  const parcel = computeParcelSpec(parcelInputs, spConfig);
  const afterDiscount = Math.max(0, subtotalPaise - discountPaise);

  const cleanPin = (options?.pincode ?? "").replace(/\D/g, "").slice(0, 6);
  const baseDeliveryPaise = Math.max(
    0,
    Number(rawSettings?.deliveryChargePaise ?? 0)
  );
  const freeThresholdPaise = Math.max(
    0,
    Number(rawSettings?.freeDeliveryPaise ?? 0)
  );
  const isFreeDelivery =
    baseDeliveryPaise <= 0 ||
    (freeThresholdPaise > 0 && subtotalPaise >= freeThresholdPaise);
  const deliveryPaise = isFreeDelivery ? 0 : baseDeliveryPaise;
  const deliveryRupees = paiseToRupees(deliveryPaise);

  let shippingQuote: ShippingQuoteDetails = {
    serviceable: true,
    deliveryRupees,
    courierName: null,
    zone: null,
    minDays: null,
    maxDays: null,
    estimatedDelivery: null,
    rates: [],
    source: isFreeDelivery ? "free_threshold" : "static",
    parcel,
  };

  if (/^\d{6}$/.test(cleanPin) && spConfig.configured && options?.checkServiceability) {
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
      shippingQuote = {
        serviceable: true,
        deliveryRupees,
        courierName: svc.selectedRate?.courier ?? "Standard Delivery",
        zone: svc.zone || null,
        minDays: svc.minDays,
        maxDays: svc.maxDays,
        estimatedDelivery: estText,
        pinCity: svc.pinCity ?? null,
        pinState: svc.pinState ?? null,
        rates: svc.rates,
        source: isFreeDelivery ? "free_threshold" : "static",
        parcel,
      };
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
      shippingQuote = {
        serviceable: true,
        deliveryRupees: 0,
        courierName: null,
        zone: null,
        minDays: null,
        maxDays: null,
        estimatedDelivery: null,
        rates: [],
        source: "free_delivery_india",
        parcel,
      };
    }
  }

  const totalPaise = afterDiscount + deliveryPaise;

  return {
    subtotalPaise,
    discountPaise,
    couponDiscountPaise,
    discoveryDiscountPaise,
    prepaidDiscountPaise,
    discoveryRewardApplied: discoveryDiscountPaise > 0,
    purchasedHasDiscoverySet,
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
        | {
            productId?: string;
            product?: { id?: string; brand?: string; images?: string[] };
          }
        | undefined;
      return {
        productId: String(variant?.productId ?? variant?.product?.id ?? ""),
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
    discoveryDiscount: paiseToRupees(Number(o.discoveryDiscountPaise ?? 0)),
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
