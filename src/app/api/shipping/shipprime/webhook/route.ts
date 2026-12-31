import { NextRequest, NextResponse } from "next/server";
import {
  getShipprimeCredentials,
  mapShipprimeToOrderStatus,
  trackShipprimeShipment,
  verifyShipprimeWebhookSecret,
} from "@/lib/server/shipprime";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { notifyAdminPaymentEvent } from "@/lib/server/web-push";

export const dynamic = "force-dynamic";

const ALERT_STATUSES = new Set([
  "UNDELIVERED",
  "RTO_INITIATED",
  "RTO",
  "RETURNED",
  "LOST",
  "LABEL_GENERATED_ERRORED",
]);

function pickStr(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number" && Number.isFinite(val)) return String(val);
  }
  return "";
}

export async function POST(req: NextRequest) {
  try {
    const creds = getShipprimeCredentials();
    const candidateSecret =
      req.nextUrl.searchParams.get("token") ||
      req.nextUrl.searchParams.get("secret") ||
      req.headers.get("x-shipprime-secret") ||
      req.headers.get("x-webhook-secret") ||
      req.headers.get("x-api-key") ||
      "";

    if (creds.webhookSecret && !verifyShipprimeWebhookSecret(candidateSecret)) {
      return NextResponse.json({ message: "Unauthorized webhook" }, { status: 401 });
    }

    const rawBody = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const body =
      (rawBody.data && typeof rawBody.data === "object"
        ? (rawBody.data as Record<string, unknown>)
        : rawBody.payload && typeof rawBody.payload === "object"
        ? (rawBody.payload as Record<string, unknown>)
        : rawBody) ?? {};

    const awb = pickStr(body, ["awb", "awbCode", "awb_code"]);
    const clientRef = pickStr(body, [
      "clientReferenceId",
      "client_reference_id",
      "clientOrderId",
      "client_order_id",
      "orderNo",
      "order_no",
    ]);
    const shipprimeOrderIdRaw = pickStr(body, [
      "orderId",
      "order_id",
      "shipprimeOrderId",
    ]);
    const payloadStatus = pickStr(body, [
      "currentStatus",
      "current_status",
      "orderStatus",
      "order_status",
      "status",
      "event",
    ]).toUpperCase();

    if (!awb && !clientRef && !shipprimeOrderIdRaw) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const sb = getSupabaseAdmin();
    let order: Record<string, unknown> | null = null;

    if (awb) {
      const { data } = await sb
        .from("Order")
        .select("*, customer:Customer!Order_customerId_fkey(name, phone)")
        .eq("awbCode", awb)
        .maybeSingle();
      order = (data as Record<string, unknown> | null) ?? null;
    }
    if (!order && clientRef) {
      const { data } = await sb
        .from("Order")
        .select("*, customer:Customer!Order_customerId_fkey(name, phone)")
        .eq("orderNo", clientRef)
        .maybeSingle();
      order = (data as Record<string, unknown> | null) ?? null;
    }
    if (!order && shipprimeOrderIdRaw && /^\d+$/.test(shipprimeOrderIdRaw)) {
      const { data } = await sb
        .from("Order")
        .select("*, customer:Customer!Order_customerId_fkey(name, phone)")
        .eq("shipprimeOrderId", Number(shipprimeOrderIdRaw))
        .maybeSingle();
      order = (data as Record<string, unknown> | null) ?? null;
    }

    if (!order) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    // Verify status directly from ShipPrime API when credentials are configured
    let resolvedStatus = creds.webhookSecret ? payloadStatus : "";
    let resolvedAwb = awb || String(order.awbCode || "");
    let resolvedCourier =
      pickStr(body, ["courier", "courierName", "courier_name"]) ||
      String(order.courierName || "");
    let resolvedEtd =
      pickStr(body, ["etd", "estimatedDelivery", "estimated_delivery"]) ||
      String(order.estimatedDelivery || "");
    let resolvedTrackUrl =
      pickStr(body, ["trackingUrl", "tracking_url", "track_url"]) ||
      String(order.trackingUrl || "");
    const resolvedLabelUrl =
      pickStr(body, ["labelUrl", "label_url"]) || String(order.labelUrl || "");
    let trackingEvents = Array.isArray(order.trackingEvents)
      ? order.trackingEvents
      : [];

    if (creds.configured) {
      try {
        const live = await trackShipprimeShipment({
          awb: resolvedAwb || null,
          clientReferenceId: String(order.orderNo || clientRef || ""),
        });
        if (live.currentStatus) {
          resolvedStatus = live.currentStatus;
        }
        if (live.awb) resolvedAwb = live.awb;
        if (live.courierName) resolvedCourier = live.courierName;
        if (live.estimatedDelivery) resolvedEtd = live.estimatedDelivery;
        if (live.trackingUrl) resolvedTrackUrl = live.trackingUrl;
        if (live.trackingEvents.length > 0) {
          trackingEvents = live.trackingEvents;
        }
      } catch {
        if (!creds.webhookSecret) {
          return NextResponse.json(
            { message: "Could not verify ShipPrime webhook against API" },
            { status: 502 }
          );
        }
      }
    }

    const mappedOrderStatus = mapShipprimeToOrderStatus(resolvedStatus);
    const updatePayload: Record<string, unknown> = {
      shippingProvider: "SHIPPRIME",
      ...(shipprimeOrderIdRaw && /^\d+$/.test(shipprimeOrderIdRaw)
        ? { shipprimeOrderId: Number(shipprimeOrderIdRaw) }
        : {}),
      ...(resolvedAwb ? { awbCode: resolvedAwb } : {}),
      ...(resolvedCourier ? { courierName: resolvedCourier } : {}),
      ...(resolvedStatus ? { shipprimeStatus: resolvedStatus } : {}),
      ...(resolvedEtd ? { estimatedDelivery: resolvedEtd } : {}),
      ...(resolvedTrackUrl ? { trackingUrl: resolvedTrackUrl } : {}),
      ...(resolvedLabelUrl ? { labelUrl: resolvedLabelUrl } : {}),
      trackingEvents,
      shipprimeUpdatedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (
      mappedOrderStatus &&
      order.orderStatus !== "DELIVERED" &&
      order.orderStatus !== "CANCELLED"
    ) {
      updatePayload.orderStatus = mappedOrderStatus;
    }

    await sb.from("Order").update(updatePayload).eq("id", String(order.id));

    if (
      resolvedStatus &&
      ALERT_STATUSES.has(resolvedStatus) &&
      resolvedStatus !== String(order.shipprimeStatus || "")
    ) {
      const cust = order.customer as { name?: string; phone?: string } | null;
      await notifyAdminPaymentEvent({
        type: "SHIPPING_ALERT",
        title: `Shipment ${resolvedStatus} — ${String(order.orderNo || "")}`,
        body: `AWB ${resolvedAwb || "N/A"}${
          resolvedCourier ? ` (${resolvedCourier})` : ""
        } updated to ${resolvedStatus}.`,
        url: "/orders",
        orderId: String(order.id),
        customerName: cust?.name ?? undefined,
        customerPhone: cust?.phone ?? undefined,
      });
    }

    return NextResponse.json({
      ok: true,
      orderNo: order.orderNo,
      shipprimeStatus: resolvedStatus || order.shipprimeStatus || null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Webhook processing failed",
      },
      { status: 500 }
    );
  }
}
