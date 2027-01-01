import crypto from "crypto";
import { getSupabaseAdmin } from "./supabase";

const DEFAULT_SHIPPRIME_BASE_URL = "https://api.shipprime.live";
const REQUEST_TIMEOUT_MS = 12000;

export interface ShipprimeRuntimeConfig {
  configured: boolean;
  baseUrl: string;
  liveRatesEnabled: boolean;
  autoCreateOrder: boolean;
  autoPack: boolean;
  preferredTpls: string[];
  pickupAddress: {
    name: string;
    phone: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    pincode: string;
    country: "India";
  };
  defaultWeightGrams: number;
  defaultLengthCm: number;
  defaultBreadthCm: number;
  defaultHeightCm: number;
  hsnCode: string;
}

export interface ParcelDimensionsInput {
  qty: number;
  weightGrams?: number | null;
  lengthCm?: number | null;
  breadthCm?: number | null;
  heightCm?: number | null;
}

export interface ComputedParcelSpec {
  weightGrams: number;
  weightKg: number;
  lengthCm: number;
  breadthCm: number;
  heightCm: number;
}

export interface ShipprimeRateOption {
  courier: string;
  forwardCharge: number;
  codCharge: number;
  totalCharge: number;
  rtoCharge: number;
}

export interface ShipprimeEstimateResult {
  serviceable: boolean;
  zone: string;
  minDays: number | null;
  maxDays: number | null;
  basedOn: string;
  pinCity?: string | null;
  pinState?: string | null;
  invalidReason?: string | null;
  selectedRate: ShipprimeRateOption | null;
  rates: ShipprimeRateOption[];
}

export interface NormalizedTrackCheckpoint {
  date: string;
  status: string;
  activity: string;
  location: string;
}

export function getShipprimeCredentials() {
  const token = (process.env.SHIPPRIME_API_TOKEN || "").trim();
  const baseUrl =
    (process.env.SHIPPRIME_BASE_URL || DEFAULT_SHIPPRIME_BASE_URL)
      .trim()
      .replace(/\/+$/, "") || DEFAULT_SHIPPRIME_BASE_URL;
  const webhookSecret = (process.env.SHIPPRIME_WEBHOOK_SECRET || "").trim();

  return {
    token,
    baseUrl,
    webhookSecret,
    configured: Boolean(token),
  };
}

export function verifyShipprimeWebhookSecret(candidate: string): boolean {
  const { webhookSecret } = getShipprimeCredentials();
  if (!webhookSecret) return true;
  const provided = (candidate || "").trim();
  if (!provided) return false;
  const expectedHash = crypto.createHash("sha256").update(webhookSecret).digest();
  const providedHash = crypto.createHash("sha256").update(provided).digest();
  return crypto.timingSafeEqual(expectedHash, providedHash);
}

function cleanTenDigitPhone(raw: unknown, fallback = "7020754990"): string {
  const digits = String(raw ?? "").replace(/\D/g, "").slice(-10);
  return /^\d{10}$/.test(digits) ? digits : fallback;
}

function cleanSixDigitPin(raw: unknown, fallback = "413001"): string {
  const digits = String(raw ?? "").replace(/\D/g, "").slice(0, 6);
  return /^\d{6}$/.test(digits) ? digits : fallback;
}

export async function getShipprimeRuntimeConfig(
  settingsRow?: Record<string, unknown> | null
): Promise<ShipprimeRuntimeConfig> {
  let row = settingsRow;
  if (!row) {
    const sb = getSupabaseAdmin();
    const { data } = await sb
      .from("ShopSettings")
      .select("*")
      .eq("id", "default")
      .maybeSingle();
    row = (data as Record<string, unknown> | null) ?? null;
  }

  const creds = getShipprimeCredentials();
  const preferredRaw = Array.isArray(row?.shipprimePreferredTpls)
    ? (row!.shipprimePreferredTpls as unknown[]).map((t) =>
        String(t).trim().toUpperCase()
      ).filter(Boolean)
    : ["XPRESSBEES", "DTDC", "SHADOWFAX", "DELHIVERY"];

  const defaultWeightGrams = Math.max(
    50,
    Math.round(
      Number(
        row?.shipprimeDefaultWeightGrams ??
          (row?.shiprocketDefaultWeightKg != null
            ? Number(row.shiprocketDefaultWeightKg) * 1000
            : 500)
      ) || 500
    )
  );

  const address2 = String(row?.shipprimePickupAddress2 ?? "Siddeshwar Peth").trim();

  return {
    configured: creds.configured,
    baseUrl: creds.baseUrl,
    liveRatesEnabled:
      typeof row?.shipprimeLiveRatesEnabled === "boolean"
        ? row.shipprimeLiveRatesEnabled
        : true,
    autoCreateOrder:
      typeof row?.shipprimeAutoCreateOrder === "boolean"
        ? row.shipprimeAutoCreateOrder
        : true,
    autoPack:
      typeof row?.shipprimeAutoPack === "boolean"
        ? row.shipprimeAutoPack
        : false,
    preferredTpls: preferredRaw,
    pickupAddress: {
      name: String(row?.shipprimePickupName || "AMiN PERFUMES").trim().slice(0, 200),
      phone: cleanTenDigitPhone(row?.shipprimePickupPhone, "7020754990"),
      address1: String(
        row?.shipprimePickupAddress1 ||
          "shop no. 5, Rahat Central Park, Kidwai chawk"
      )
        .trim()
        .slice(0, 250),
      ...(address2 ? { address2: address2.slice(0, 250) } : {}),
      city: String(row?.shipprimePickupCity || "Solapur").trim().slice(0, 100),
      state: String(row?.shipprimePickupState || "Maharashtra").trim().slice(0, 100),
      pincode: cleanSixDigitPin(row?.shipprimePickupPincode, "413001"),
      country: "India",
    },
    defaultWeightGrams,
    defaultLengthCm: Math.max(
      1,
      Number(row?.shipprimeDefaultLengthCm ?? row?.shiprocketDefaultLengthCm ?? 15) || 15
    ),
    defaultBreadthCm: Math.max(
      1,
      Number(row?.shipprimeDefaultBreadthCm ?? row?.shiprocketDefaultBreadthCm ?? 10) || 10
    ),
    defaultHeightCm: Math.max(
      1,
      Number(row?.shipprimeDefaultHeightCm ?? row?.shiprocketDefaultHeightCm ?? 8) || 8
    ),
    hsnCode:
      String(row?.shipprimeHsnCode || row?.shiprocketHsnCode || "330300")
        .trim()
        .slice(0, 8) || "330300",
  };
}

export function computeParcelSpec(
  items: ParcelDimensionsInput[],
  defaults: Pick<
    ShipprimeRuntimeConfig,
    | "defaultWeightGrams"
    | "defaultLengthCm"
    | "defaultBreadthCm"
    | "defaultHeightCm"
  >
): ComputedParcelSpec {
  const safeItems = items.length > 0 ? items : [{ qty: 1 }];
  let totalQty = 0;
  let explicitGrams = 0;
  let hasAnyExplicit = false;
  let unsetQty = 0;

  let maxLength = defaults.defaultLengthCm;
  let maxBreadth = defaults.defaultBreadthCm;
  let maxHeight = defaults.defaultHeightCm;

  for (const item of safeItems) {
    const qty = Math.max(1, Math.floor(Number(item.qty) || 1));
    totalQty += qty;

    if (item.weightGrams != null && Number(item.weightGrams) > 0) {
      hasAnyExplicit = true;
      explicitGrams += Number(item.weightGrams) * qty;
    } else {
      unsetQty += qty;
    }

    if (item.lengthCm != null && Number(item.lengthCm) > 0) {
      maxLength = Math.max(maxLength, Number(item.lengthCm));
    }
    if (item.breadthCm != null && Number(item.breadthCm) > 0) {
      maxBreadth = Math.max(maxBreadth, Number(item.breadthCm));
    }
    if (item.heightCm != null && Number(item.heightCm) > 0) {
      maxHeight = Math.max(maxHeight, Number(item.heightCm));
    }
  }

  let weightGrams = defaults.defaultWeightGrams;
  if (hasAnyExplicit) {
    weightGrams = explicitGrams + unsetQty * defaults.defaultWeightGrams;
  } else if (totalQty > 1) {
    weightGrams = defaults.defaultWeightGrams * totalQty;
  }

  const finalGrams = Math.max(50, Math.round(weightGrams));
  return {
    weightGrams: finalGrams,
    weightKg: Number((finalGrams / 1000).toFixed(3)),
    lengthCm: Number(Math.max(1, maxLength).toFixed(2)),
    breadthCm: Number(Math.max(1, maxBreadth).toFixed(2)),
    heightCm: Number(Math.max(1, maxHeight).toFixed(2)),
  };
}

export async function shipprimeRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const { token, baseUrl, configured } = getShipprimeCredentials();
  if (!configured) {
    throw new Error("SHIPPRIME_API_TOKEN is not configured in server secrets.");
  }

  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { message: text };
    }
  }

  if (!res.ok) {
    throw new Error(
      String(json.message || `ShipPrime API error (${res.status})`)
    );
  }
  return json as T;
}

const STATE_ALIASES: Record<string, string> = {
  "nct of delhi": "delhi",
  "new delhi": "delhi",
  delhi: "delhi",
  orissa: "odisha",
  odisha: "odisha",
  pondicherry: "puducherry",
  puducherry: "puducherry",
  uttaranchal: "uttarakhand",
  uttarakhand: "uttarakhand",
  "jammu and kashmir": "jammu and kashmir",
  "jammu kashmir": "jammu and kashmir",
  "j and k": "jammu and kashmir",
  jk: "jammu and kashmir",
  "andaman and nicobar": "andaman and nicobar islands",
  "andaman and nicobar islands": "andaman and nicobar islands",
  "dadra and nagar haveli": "dadra and nagar haveli and daman and diu",
  "daman and diu": "dadra and nagar haveli and daman and diu",
  "dadra and nagar haveli and daman and diu":
    "dadra and nagar haveli and daman and diu",
};

function normalizeStateName(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return STATE_ALIASES[cleaned] ?? cleaned;
}

async function lookupIndianPincode(pincode: string): Promise<{
  status: "VALID" | "INVALID" | "UNAVAILABLE";
  district?: string;
  state?: string;
}> {
  try {
    const res = await fetch(
      `https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!res.ok) return { status: "UNAVAILABLE" };
    const data = (await res.json().catch(() => null)) as Array<{
      Status?: string;
      PostOffice?: Array<{ District?: string; State?: string }>;
    }> | null;
    const entry = Array.isArray(data) ? data[0] : null;
    if (!entry) return { status: "UNAVAILABLE" };
    if (
      String(entry.Status || "").toLowerCase() !== "success" ||
      !Array.isArray(entry.PostOffice) ||
      entry.PostOffice.length === 0
    ) {
      return { status: "INVALID" };
    }
    const poList = entry.PostOffice as Array<{
      District?: string;
      State?: string;
    }>;
    const freq = new Map<string, number>();
    for (const item of poList) {
      const d = item.District ? String(item.District).trim() : "";
      if (d) freq.set(d, (freq.get(d) ?? 0) + 1);
    }
    let bestDistrict = poList[0]?.District
      ? String(poList[0].District).trim()
      : undefined;
    let bestCount = -1;
    for (const [d, count] of freq.entries()) {
      if (count > bestCount) {
        bestCount = count;
        bestDistrict = d;
      }
    }
    const poState = poList[0]?.State ? String(poList[0].State).trim() : undefined;
    return {
      status: "VALID",
      district: bestDistrict,
      state: poState,
    };
  } catch {
    return { status: "UNAVAILABLE" };
  }
}

export async function checkShipprimeServiceability(params: {
  pickupPincode: string;
  deliveryPincode: string;
  expectedState?: string;
  weightGrams: number;
  preferredTpls?: string[];
}): Promise<ShipprimeEstimateResult> {
  const pickup = cleanSixDigitPin(params.pickupPincode);
  const delivery = cleanSixDigitPin(params.deliveryPincode, "");
  if (!/^\d{6}$/.test(delivery)) {
    throw new Error("Valid 6-digit delivery pincode is required.");
  }

  // Indian commercial PIN codes start with 1-8 and cannot be repeated/trivial sequences
  if (
    !/^[1-8]\d{5}$/.test(delivery) ||
    /^(\d)\1{5}$/.test(delivery) ||
    delivery === "123456"
  ) {
    return {
      serviceable: false,
      zone: "",
      minDays: null,
      maxDays: null,
      basedOn: "",
      invalidReason: `Pincode ${delivery} is not a valid Indian pincode.`,
      selectedRate: null,
      rates: [],
    };
  }

  const weightGrams = Math.max(50, Math.round(params.weightGrams));
  const [eddRes, ratesRes, postal] = await Promise.all([
    shipprimeRequest<{
      status?: string;
      zone?: string;
      minDays?: number;
      maxDays?: number;
      basedOn?: string;
    }>(
      `/v1/forward/edd?pickupPincode=${encodeURIComponent(
        pickup
      )}&deliveryPincode=${encodeURIComponent(delivery)}`,
      { method: "GET" }
    ),
    shipprimeRequest<{
      status?: string;
      zone?: string;
      rates?: Array<Record<string, unknown>>;
    }>(
      `/v1/forward/rates?pickupPincode=${encodeURIComponent(
        pickup
      )}&deliveryPincode=${encodeURIComponent(
        delivery
      )}&weightGrams=${weightGrams}&paymentMethod=PREPAID`,
      { method: "GET" }
    ),
    lookupIndianPincode(delivery),
  ]);

  if (postal.status === "INVALID") {
    return {
      serviceable: false,
      zone: "",
      minDays: null,
      maxDays: null,
      basedOn: "",
      invalidReason: `Pincode ${delivery} does not exist. Please enter a valid Indian pincode.`,
      selectedRate: null,
      rates: [],
    };
  }

  if (
    postal.status === "VALID" &&
    postal.state &&
    params.expectedState?.trim()
  ) {
    const pinNorm = normalizeStateName(postal.state);
    const expNorm = normalizeStateName(params.expectedState);
    if (pinNorm && expNorm && pinNorm !== expNorm) {
      const place = [postal.district, postal.state].filter(Boolean).join(", ");
      return {
        serviceable: false,
        zone: "",
        minDays: null,
        maxDays: null,
        basedOn: "",
        pinCity: postal.district ?? null,
        pinState: postal.state,
        invalidReason: `Pincode ${delivery} belongs to ${place}, which does not match ${params.expectedState.trim()}.`,
        selectedRate: null,
        rates: [],
      };
    }
  }

  // Require ShipPrime EDD zone (rates API sometimes returns a fallback ROI zone for bogus PINs)
  const eddZone = String(eddRes.zone || "").trim();
  const zone = eddZone;
  const rates: ShipprimeRateOption[] = (
    Array.isArray(ratesRes.rates) ? ratesRes.rates : []
  ).map((r) => ({
    courier: String(r.courier || "").toUpperCase(),
    forwardCharge: Number(r.forwardCharge ?? 0),
    codCharge: Number(r.codCharge ?? 0),
    totalCharge: Number(r.totalCharge ?? r.forwardCharge ?? 0),
    rtoCharge: Number(r.rtoCharge ?? 0),
  }));

  // Respect configured TPL preference list if provided; else cheapest first
  const prefs = (params.preferredTpls ?? []).map((t) => t.toUpperCase());
  const preferredRates =
    prefs.length > 0 ? rates.filter((r) => prefs.includes(r.courier)) : rates;
  const candidatePool = preferredRates.length > 0 ? preferredRates : rates;
  const selectedRate =
    candidatePool
      .slice()
      .sort((a, b) => a.totalCharge - b.totalCharge)[0] ?? null;

  const serviceable = Boolean(eddZone) && rates.length > 0;

  return {
    serviceable,
    zone,
    minDays: eddRes.minDays != null ? Number(eddRes.minDays) : null,
    maxDays: eddRes.maxDays != null ? Number(eddRes.maxDays) : null,
    basedOn: String(eddRes.basedOn || ""),
    pinCity: postal.district ?? null,
    pinState: postal.state ?? null,
    invalidReason: serviceable
      ? null
      : `Delivery is not available to pincode ${delivery}.`,
    selectedRate,
    rates,
  };
}

export async function createShipprimeOrderForOrder(
  orderId: string,
  overrides?: {
    weightGrams?: number;
    preferredTpls?: string[];
    autoPack?: boolean;
  }
) {
  const sb = getSupabaseAdmin();
  const { data: order, error } = await sb
    .from("Order")
    .select("*, customer:Customer!Order_customerId_fkey(name, phone), items:OrderItem(*, variant:Variant(*))")
    .eq("id", orderId)
    .single();

  if (error || !order) {
    throw new Error(error?.message || "Order not found");
  }

  if (order.shipprimeOrderId || order.awbCode) {
    return {
      alreadyExists: true,
      shipprimeOrderId: order.shipprimeOrderId ? Number(order.shipprimeOrderId) : null,
      awb: order.awbCode ? String(order.awbCode) : null,
      courier: order.courierName ? String(order.courierName) : null,
      labelUrl: order.labelUrl ? String(order.labelUrl) : null,
      status: String(order.shipprimeStatus || "CONFIRMED"),
    };
  }

  const cfg = await getShipprimeRuntimeConfig();
  if (!cfg.configured) {
    throw new Error("ShipPrime API token is not configured.");
  }

  const items = (order.items ?? []) as Array<
    Record<string, unknown> & {
      variant?: Record<string, unknown> & {
        product?: { images?: string[] };
      };
    }
  >;
  const computed = computeParcelSpec(
    items.map((it) => ({
      qty: Number(it.qty ?? 1),
      weightGrams:
        it.variant?.weightGrams != null ? Number(it.variant.weightGrams) : null,
      lengthCm:
        it.variant?.lengthCm != null ? Number(it.variant.lengthCm) : null,
      breadthCm:
        it.variant?.breadthCm != null ? Number(it.variant.breadthCm) : null,
      heightCm:
        it.variant?.heightCm != null ? Number(it.variant.heightCm) : null,
    })),
    cfg
  );

  const weightGrams = Math.max(
    50,
    Math.round(
      overrides?.weightGrams ??
        (order.packageWeightKg != null
          ? Number(order.packageWeightKg) * 1000
          : computed.weightGrams)
    )
  );

  const addr = (order.shippingAddress ?? {}) as Record<string, unknown>;
  const cust = order.customer as { name?: string; phone?: string } | null;
  const recipientName = String(
    addr.recipientName || cust?.name || "AMIN Customer"
  )
    .trim()
    .slice(0, 200);
  const deliveryPhone = cleanTenDigitPhone(addr.phone || cust?.phone, "");
  const deliveryPin = cleanSixDigitPin(addr.pincode, "");
  if (!/^\d{10}$/.test(deliveryPhone) || !/^\d{6}$/.test(deliveryPin)) {
    throw new Error("Order is missing a valid 10-digit phone or 6-digit pincode.");
  }

  const address2 = String(addr.line2 || "").trim().slice(0, 250);
  const declaredValue = Math.max(
    1,
    Math.round(
      Number(order.totalPaise ?? order.subtotalPaise ?? 100) / 100
    )
  );

  const tpls = (
    overrides?.preferredTpls && overrides.preferredTpls.length > 0
      ? overrides.preferredTpls
      : cfg.preferredTpls
  )
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);

  const isCodOrder =
    order.paymentMode === "COD" || order.paymentMode === "PARTIAL_COD";
  const collectibleAmount = isCodOrder
    ? Math.max(
        1,
        Math.round(
          Number(order.codBalancePaise ?? order.totalPaise ?? 0) / 100
        )
      )
    : 0;

  const basePayload: Record<string, unknown> = {
    clientReferenceId: String(order.orderNo).slice(0, 64),
    paymentMethod: isCodOrder ? "COD" : "PREPAID",
    ...(isCodOrder ? { collectibleAmount } : {}),
    weightGrams,
    declaredValue,
    autoPack: overrides?.autoPack ?? cfg.autoPack,
    ...(tpls.length > 0 ? { preferredTpls: tpls } : {}),
    items: items.slice(0, 50).map((it) => ({
      name: `${String(it.productName)} (${String(it.mlSize)})`.slice(0, 200),
      sku: String(it.sku || "AMIN-SKU").slice(0, 64),
      quantity: Math.max(1, Number(it.qty ?? 1)),
      price: Math.max(0, Math.round(Number(it.unitPricePaise ?? 0) / 100)),
      hsnCode: cfg.hsnCode,
    })),
    pickupAddress: cfg.pickupAddress,
    deliveryAddress: {
      name: recipientName,
      phone: deliveryPhone,
      address1: String(addr.line1 || "Customer Address").trim().slice(0, 250),
      ...(address2 ? { address2 } : {}),
      city: String(addr.city || "").trim().slice(0, 100),
      state: String(addr.state || "").trim().slice(0, 100),
      pincode: deliveryPin,
      country: "India",
    },
  };

  const fullPayload: Record<string, unknown> = {
    ...basePayload,
    weight: Number((weightGrams / 1000).toFixed(3)),
    length: computed.lengthCm,
    breadth: computed.breadthCm,
    height: computed.heightCm,
    lengthCm: computed.lengthCm,
    breadthCm: computed.breadthCm,
    heightCm: computed.heightCm,
  };

  const cmOnlyPayload: Record<string, unknown> = {
    ...basePayload,
    lengthCm: computed.lengthCm,
    breadthCm: computed.breadthCm,
    heightCm: computed.heightCm,
  };

  type ForwardRes = {
    status?: string;
    awb?: string;
    courier?: string;
    orderId?: number;
    labelUrl?: string;
    orderStatus?: string;
    clientReferenceId?: string;
  };

  const sendForward = async (): Promise<ForwardRes> => {
    for (const candidate of [fullPayload, cmOnlyPayload, basePayload]) {
      try {
        return await shipprimeRequest<ForwardRes>("/v1/forward", {
          method: "POST",
          body: JSON.stringify(candidate),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message.toLowerCase() : "";
        const isSchemaFieldErr =
          msg.includes("unrecognized") ||
          msg.includes("should not exist") ||
          msg.includes("unknown") ||
          msg.includes("additional");
        if (!isSchemaFieldErr || candidate === basePayload) {
          throw err;
        }
      }
    }
    throw new Error("ShipPrime order creation failed");
  };

  try {
    const res = await sendForward();

    const isPacked = Boolean(res.awb);
    const nextOrderStatus =
      isPacked &&
      (order.orderStatus === "PLACED" || order.orderStatus === "CONFIRMED")
        ? "PACKED"
        : order.orderStatus;

    await sb
      .from("Order")
      .update({
        shippingProvider: "SHIPPRIME",
        shipprimeOrderId: res.orderId ?? null,
        shipprimeStatus: res.orderStatus || (isPacked ? "PACKED" : "CONFIRMED"),
        awbCode: res.awb || order.awbCode || null,
        courierName: res.courier || order.courierName || null,
        labelUrl: res.labelUrl || order.labelUrl || null,
        orderStatus: nextOrderStatus,
        packageWeightKg: Number((weightGrams / 1000).toFixed(3)),
        packageLengthCm: computed.lengthCm,
        packageBreadthCm: computed.breadthCm,
        packageHeightCm: computed.heightCm,
        shipprimeSyncError: null,
        shipprimeUpdatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .eq("id", orderId);

    return {
      alreadyExists: false,
      shipprimeOrderId: res.orderId ?? null,
      awb: res.awb ?? null,
      courier: res.courier ?? null,
      labelUrl: res.labelUrl ?? null,
      status: res.orderStatus || (isPacked ? "PACKED" : "CONFIRMED"),
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "ShipPrime order creation failed";
    await sb
      .from("Order")
      .update({
        packageWeightKg: Number((weightGrams / 1000).toFixed(3)),
        packageLengthCm: computed.lengthCm,
        packageBreadthCm: computed.breadthCm,
        packageHeightCm: computed.heightCm,
        shipprimeSyncError: message,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", orderId);
    throw err;
  }
}

export function mapShipprimeToOrderStatus(
  statusText?: string | null
): "CONFIRMED" | "PACKED" | "SHIPPED" | "DELIVERED" | null {
  const s = String(statusText || "").trim().toUpperCase();
  if (s === "DELIVERED") return "DELIVERED";
  if (["SHIPPED", "OUT_FOR_DELIVERY"].includes(s)) return "SHIPPED";
  if (s === "PACKED") return "PACKED";
  if (s === "CONFIRMED") return "CONFIRMED";
  return null;
}

export async function trackShipprimeShipment(params: {
  awb?: string | null;
  clientReferenceId?: string | null;
}) {
  const cleanAwb = (params.awb || "").trim();
  const cleanRef = (params.clientReferenceId || "").trim();
  if (!cleanAwb && !cleanRef) {
    throw new Error("AWB or order reference is required to track.");
  }

  let trackingEvents: NormalizedTrackCheckpoint[] = [];
  let courierName = "";
  let currentStatus = "";
  let trackingUrl = "";
  let estimatedDelivery = "";
  let awbOut = cleanAwb;

  if (cleanAwb) {
    try {
      const ext = await shipprimeRequest<{
        tracking_data?: {
          track_url?: string;
          etd?: string | null;
          shipment_track?: Array<{
            courier_name?: string;
            current_status?: string;
          }>;
          shipment_track_activities?: Array<{
            date?: string;
            status?: string;
            activity?: string;
            location?: string;
          }>;
          shipprime?: {
            status?: string;
          };
        };
      }>(`/v1/external/courier/track/awb/${encodeURIComponent(cleanAwb)}`, {
        method: "GET",
      });

      const td = ext.tracking_data;
      const head = td?.shipment_track?.[0];
      courierName = String(head?.courier_name || "");
      currentStatus = String(
        td?.shipprime?.status || head?.current_status || ""
      ).toUpperCase();
      trackingUrl = String(td?.track_url || "");
      estimatedDelivery = td?.etd ? String(td.etd) : "";
      if (Array.isArray(td?.shipment_track_activities)) {
        trackingEvents = td!.shipment_track_activities!.map((a) => ({
          date: String(a.date ?? ""),
          status: String(a.status ?? ""),
          activity: String(a.activity ?? a.status ?? ""),
          location: String(a.location ?? ""),
        }));
      }
    } catch {
      // Fallback to /v1/forward/track below
    }
  }

  if (!currentStatus || trackingEvents.length === 0) {
    const qs = cleanAwb
      ? `awbs=${encodeURIComponent(cleanAwb)}`
      : `clientReferenceIds=${encodeURIComponent(cleanRef)}`;
    const fwd = await shipprimeRequest<{
      results?: Array<{
        awb?: string;
        currentStatus?: string;
        statusDate?: string;
        history?: Array<{ status?: string; statusDate?: string }>;
      }>;
    }>(`/v1/forward/track?${qs}`, { method: "GET" });

    const rec = fwd.results?.[0];
    if (rec) {
      awbOut = rec.awb || awbOut;
      currentStatus = String(rec.currentStatus || currentStatus || "").toUpperCase();
      if (trackingEvents.length === 0 && Array.isArray(rec.history)) {
        trackingEvents = rec.history.map((h) => ({
          date: String(h.statusDate ?? ""),
          status: String(h.status ?? ""),
          activity: String(h.status ?? ""),
          location: "",
        }));
      }
    }
  }

  return {
    awb: awbOut || null,
    courierName: courierName || null,
    currentStatus: currentStatus || null,
    estimatedDelivery: estimatedDelivery || null,
    trackingUrl: trackingUrl || null,
    trackingEvents,
  };
}
