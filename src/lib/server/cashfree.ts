import crypto from "crypto";
import {
  isDiscoverySetProduct,
  paiseToRupees,
  rupeesToPaise,
  serializeOrderRow,
  syncCustomerDiscoveryRewardOnOrder,
} from "./domain";
import {
  createShipprimeOrderForOrder,
  getShipprimeRuntimeConfig,
} from "./shipprime";
import { getSupabaseAdmin } from "./supabase";
import { notifyAdminPaymentEvent } from "./web-push";

export function getCashfreeCredentials() {
  const appId = (process.env.CASHFREE_APP_ID || "").trim();
  const secretKey = (process.env.CASHFREE_SECRET_KEY || "").trim();
  const webhookSecret =
    (process.env.CASHFREE_WEBHOOK_SECRET || "").trim() || secretKey;
  const isTestKey =
    appId.toUpperCase().startsWith("TEST") ||
    secretKey.toLowerCase().includes("_test_");

  return {
    appId,
    secretKey,
    webhookSecret,
    mode: "production" as const,
    baseUrl: "https://api.cashfree.com/pg",
    isTestKey,
    configured:
      Boolean(appId && secretKey) &&
      !appId.includes("xxxx") &&
      !secretKey.includes("xxxx") &&
      !isTestKey,
  };
}

export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestamp: string,
  signature: string,
  secretKey: string
): boolean {
  if (!timestamp || !signature || !secretKey) return false;
  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(`${timestamp}${rawBody}`)
    .digest("base64");
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function fetchCashfreeOrderStatus(orderId: string) {
  const { appId, secretKey, baseUrl, configured, isTestKey } =
    getCashfreeCredentials();
  if (!configured) {
    throw new Error(
      isTestKey
        ? "Cashfree sandbox/test keys are disabled. Add Production CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Cloudflare environment variables."
        : "Cashfree Production is not configured yet. Add CASHFREE_APP_ID and CASHFREE_SECRET_KEY in Cloudflare environment variables."
    );
  }

  const headers = {
    "x-api-version": "2023-08-01",
    "x-client-id": appId,
    "x-client-secret": secretKey,
  };

  const [orderRes, paymentsRes] = await Promise.all([
    fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}`, { headers }),
    fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}/payments`, {
      headers,
    }),
  ]);

  const orderJson = (await orderRes.json().catch(() => ({}))) as {
    order_id?: string;
    cf_order_id?: string | number;
    order_status?: string;
    message?: string;
  };
  const paymentsList = (await paymentsRes.json().catch(() => [])) as Array<{
    cf_payment_id?: string | number;
    payment_status?: string;
    payment_message?: string;
    error_details?: { error_description?: string };
  }>;

  if (!orderRes.ok) {
    throw new Error(orderJson.message || "Unable to fetch Cashfree order status");
  }

  const latestPayment = Array.isArray(paymentsList) ? paymentsList[0] : undefined;
  return {
    orderStatus: String(orderJson.order_status || "ACTIVE").toUpperCase(),
    cfOrderId: orderJson.cf_order_id ? String(orderJson.cf_order_id) : undefined,
    cfPaymentId: latestPayment?.cf_payment_id
      ? String(latestPayment.cf_payment_id)
      : undefined,
    paymentStatus: latestPayment?.payment_status
      ? String(latestPayment.payment_status).toUpperCase()
      : undefined,
    failureReason:
      latestPayment?.error_details?.error_description ||
      latestPayment?.payment_message ||
      undefined,
  };
}

async function formatSessionDetailsForAlert(
  sb: ReturnType<typeof getSupabaseAdmin>,
  session: Record<string, unknown>
) {
  const addr = (session.shippingAddress ?? {}) as {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  const fullAddress = [
    addr.line1,
    addr.line2,
    addr.city,
    addr.state,
    addr.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  const rawItems = Array.isArray(session.items)
    ? (session.items as Array<{ variantId?: string; qty?: number }>)
    : [];
  const variantIds = Array.from(
    new Set(rawItems.map((i) => i.variantId).filter(Boolean))
  ) as string[];

  let itemsSummary = `${rawItems.length} item(s)`;
  if (variantIds.length > 0) {
    const { data: vRows } = await sb
      .from("Variant")
      .select("id, mlSize, product:Product(name)")
      .in("id", variantIds);
    const vMap = new Map<string, { name: string; ml: string }>();
    for (const v of vRows ?? []) {
      const prod = v.product as { name?: string } | null;
      vMap.set(String(v.id), {
        name: prod?.name || "Fragrance",
        ml: String(v.mlSize || ""),
      });
    }
    const labels = rawItems.map((it) => {
      const meta = it.variantId ? vMap.get(it.variantId) : undefined;
      return meta
        ? `${meta.name} (${meta.ml}) x${it.qty ?? 1}`
        : `Item x${it.qty ?? 1}`;
    });
    if (labels.length > 0) itemsSummary = labels.join(", ");
  }

  return { fullAddress, itemsSummary };
}

export async function completeCashfreePaidOrder(params: {
  cashfreeOrderId: string;
  cfPaymentId?: string;
}) {
  const sb = getSupabaseAdmin();
  const { data: session, error: sessErr } = await sb
    .from("PaymentSession")
    .select("*")
    .eq("cashfreeOrderId", params.cashfreeOrderId)
    .maybeSingle();

  if (sessErr || !session) {
    throw new Error("Payment session not found for this order.");
  }

  if (session.orderId) {
    const { data: existingOrder } = await sb
      .from("Order")
      .select(
        "*, customer:Customer!Order_customerId_fkey(name, phone), items:OrderItem(*, variant:Variant(product:Product(brand, images)))"
      )
      .eq("id", session.orderId)
      .single();
    if (existingOrder) {
      return serializeOrderRow(existingOrder as Record<string, unknown>);
    }
  }

  const { data: orderId, error: rpcErr } = await sb.rpc(
    "create_online_order_tx",
    {
      p_customer_id: session.customerId,
      p_customer_name: session.customerName,
      p_items: session.items,
      p_coupon_code: session.couponCode,
      p_delivery_paise: session.deliveryPaise,
      p_subtotal_paise: session.subtotalPaise,
      p_discount_paise: session.discountPaise,
      p_total_paise: session.totalPaise,
      p_payment_status: "PAID",
      p_razorpay_order_id: params.cashfreeOrderId,
      p_razorpay_payment_id: params.cfPaymentId || `CF_${params.cashfreeOrderId}`,
      p_shipping_address: session.shippingAddress,
    }
  );

  let effectiveOrderId = orderId ? String(orderId) : "";
  if (rpcErr || !effectiveOrderId) {
    const isDup =
      rpcErr?.code === "23505" ||
      String(rpcErr?.message ?? "").toLowerCase().includes("duplicate key");
    if (isDup) {
      const { data: raceOrd } = await sb
        .from("Order")
        .select("id")
        .eq("razorpayOrderId", params.cashfreeOrderId)
        .maybeSingle();
      if (raceOrd?.id) {
        effectiveOrderId = String(raceOrd.id);
      }
    }
    if (!effectiveOrderId) {
      throw new Error(rpcErr?.message || "Failed to finalize paid order");
    }
  }

  await sb
    .from("PaymentSession")
    .update({
      status: "PAID",
      orderId: effectiveOrderId,
      cfPaymentId: params.cfPaymentId || session.cfPaymentId,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", session.id);

  try {
    const sessItems = Array.isArray(session.items)
      ? (session.items as Array<{ variantId?: string }>)
      : [];
    const sessVarIds = sessItems.map((i) => i.variantId).filter(Boolean) as string[];
    let purchasedHasDiscoverySet = false;
    if (sessVarIds.length > 0) {
      const { data: vProds } = await sb
        .from("Variant")
        .select("id, product:Product(slug, name, isDiscoverySet)")
        .in("id", sessVarIds);
      purchasedHasDiscoverySet = (vProds ?? []).some((vp) => {
        const pr = Array.isArray(vp.product) ? vp.product[0] : vp.product;
        return isDiscoverySetProduct(
          pr as { slug?: string; name?: string; isDiscoverySet?: boolean } | null
        );
      });
    }
    await syncCustomerDiscoveryRewardOnOrder({
      customerId: String(session.customerId),
      orderId: effectiveOrderId,
      purchasedHasDiscoverySet,
      redeemedDiscoveryDiscountPaise: Number(session.discoveryDiscountPaise ?? 0),
    });
  } catch (rewErr) {
    console.error("[Cashfree] Discovery reward sync error:", rewErr);
  }

  // Persist quoted parcel dimensions & courier metadata, then auto-create ShipPrime order
  const shippingQuote = (session.shippingQuote ?? null) as {
    courierName?: string | null;
    zone?: string | null;
    deliveryRupees?: number | null;
    estimatedDelivery?: string | null;
    parcel?: {
      weightKg?: number;
      lengthCm?: number;
      breadthCm?: number;
      heightCm?: number;
    };
  } | null;

  if (shippingQuote) {
    await sb
      .from("Order")
      .update({
        shippingProvider: "SHIPPRIME",
        courierName: shippingQuote.courierName ?? null,
        shipprimeZone: shippingQuote.zone ?? null,
        shippingRatePaise:
          shippingQuote.deliveryRupees != null
            ? rupeesToPaise(shippingQuote.deliveryRupees)
            : session.deliveryPaise,
        estimatedDelivery: shippingQuote.estimatedDelivery ?? null,
        packageWeightKg: shippingQuote.parcel?.weightKg ?? null,
        packageLengthCm: shippingQuote.parcel?.lengthCm ?? null,
        packageBreadthCm: shippingQuote.parcel?.breadthCm ?? null,
        packageHeightCm: shippingQuote.parcel?.heightCm ?? null,
      })
      .eq("id", effectiveOrderId);
  }

  const spCfg = await getShipprimeRuntimeConfig();
  if (spCfg.autoCreateOrder && spCfg.configured) {
    try {
      await createShipprimeOrderForOrder(effectiveOrderId);
    } catch (spErr) {
      const spMsg =
        spErr instanceof Error ? spErr.message : "ShipPrime auto-sync failed";
      await notifyAdminPaymentEvent({
        type: "SHIPPING_ALERT",
        title: `ShipPrime Auto-Sync Failed — ${session.customerName}`,
        body: `Order paid (₹${paiseToRupees(Number(session.totalPaise)).toLocaleString("en-IN")}), but ShipPrime order sync failed: ${spMsg}. Open Orders to retry.`,
        url: "/orders",
        orderId: effectiveOrderId,
        customerName: session.customerName,
        customerPhone: session.customerPhone,
        amountPaise: Number(session.totalPaise),
      });
    }
  }

  const { data: orderRow } = await sb
    .from("Order")
    .select(
      "*, customer:Customer!Order_customerId_fkey(name, phone), items:OrderItem(*, variant:Variant(product:Product(brand, images)))"
    )
    .eq("id", effectiveOrderId)
    .single();

  if (!session.notifiedPaidAt) {
    await sb
      .from("PaymentSession")
      .update({ notifiedPaidAt: new Date().toISOString() })
      .eq("id", session.id);

    const amountRs = paiseToRupees(Number(session.totalPaise));
    const { fullAddress, itemsSummary } = await formatSessionDetailsForAlert(
      sb,
      session as Record<string, unknown>
    );
    await notifyAdminPaymentEvent({
      type: "PAYMENT_PAID",
      title: `Order Paid ${orderRow?.orderNo || ""} — ₹${amountRs.toLocaleString("en-IN")}`,
      body: `${session.customerName} (+91 ${session.customerPhone}) • Address: ${fullAddress || "N/A"} • Items: ${itemsSummary}`,
      url: "/orders",
      cashfreeOrderId: params.cashfreeOrderId,
      orderId: effectiveOrderId,
      customerName: session.customerName,
      customerPhone: session.customerPhone,
      amountPaise: Number(session.totalPaise),
    });
  }

  return serializeOrderRow((orderRow ?? {}) as Record<string, unknown>);
}

export async function markCashfreePaymentIncomplete(params: {
  cashfreeOrderId: string;
  status: "INCOMPLETE" | "FAILED";
  reason?: string;
}) {
  const sb = getSupabaseAdmin();
  const { data: session } = await sb
    .from("PaymentSession")
    .select("*")
    .eq("cashfreeOrderId", params.cashfreeOrderId)
    .maybeSingle();

  if (!session || session.status === "PAID" || session.orderId) {
    return;
  }

  const cleanReason =
    params.reason?.trim() ||
    (params.status === "FAILED"
      ? "Payment failed at gateway"
      : "Customer closed or did not complete checkout");

  await sb
    .from("PaymentSession")
    .update({
      status: params.status,
      failureReason: cleanReason,
      updatedAt: new Date().toISOString(),
    })
    .eq("id", session.id);

  if (!session.notifiedIncompleteAt) {
    await sb
      .from("PaymentSession")
      .update({ notifiedIncompleteAt: new Date().toISOString() })
      .eq("id", session.id);

    const amountRs = paiseToRupees(Number(session.totalPaise));
    const { fullAddress, itemsSummary } = await formatSessionDetailsForAlert(
      sb,
      session as Record<string, unknown>
    );
    await notifyAdminPaymentEvent({
      type: params.status === "FAILED" ? "PAYMENT_FAILED" : "PAYMENT_INCOMPLETE",
      title: `Payment Not Completed — ₹${amountRs.toLocaleString("en-IN")}`,
      body: `${session.customerName} (+91 ${session.customerPhone}) • ${cleanReason} • Address: ${fullAddress || "N/A"} • Items: ${itemsSummary}`,
      url: "/orders",
      cashfreeOrderId: params.cashfreeOrderId,
      customerName: session.customerName,
      customerPhone: session.customerPhone,
      amountPaise: Number(session.totalPaise),
    });
  }
}

