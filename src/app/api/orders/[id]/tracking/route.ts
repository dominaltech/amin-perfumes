import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { serializeOrderRow } from "@/lib/server/domain";
import {
  getShipprimeCredentials,
  mapShipprimeToOrderStatus,
  trackShipprimeShipment,
} from "@/lib/server/shipprime";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const sb = getSupabaseAdmin();
    const { data: order, error } = await sb
      .from("Order")
      .select(
        "*, customer:Customer!Order_customerId_fkey(name, phone), items:OrderItem(*, variant:Variant(product:Product(brand, images)))"
      )
      .eq("id", id)
      .eq("customerId", customerId)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json({ message: "Order not found" }, { status: 404 });
    }

    const force = req.nextUrl.searchParams.get("refresh") === "1";
    const lastUpdatedMs = order.shipprimeUpdatedAt
      ? new Date(String(order.shipprimeUpdatedAt)).getTime()
      : 0;
    const stale = Date.now() - lastUpdatedMs > 2 * 60 * 1000;

    if (
      (order.awbCode || order.shipprimeOrderId) &&
      getShipprimeCredentials().configured &&
      (force || stale) &&
      order.orderStatus !== "CANCELLED"
    ) {
      try {
        const live = await trackShipprimeShipment({
          awb: order.awbCode ? String(order.awbCode) : null,
          clientReferenceId: order.orderNo ? String(order.orderNo) : null,
        });
        const mappedStatus = mapShipprimeToOrderStatus(live.currentStatus);
        const updatePayload: Record<string, unknown> = {
          awbCode: live.awb || order.awbCode,
          shipprimeStatus: live.currentStatus || order.shipprimeStatus,
          courierName: live.courierName || order.courierName,
          estimatedDelivery:
            live.estimatedDelivery || order.estimatedDelivery,
          trackingUrl: live.trackingUrl || order.trackingUrl,
          trackingEvents:
            live.trackingEvents.length > 0
              ? live.trackingEvents
              : order.trackingEvents,
          shipprimeUpdatedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (
          mappedStatus &&
          order.orderStatus !== "DELIVERED" &&
          order.orderStatus !== "CANCELLED"
        ) {
          updatePayload.orderStatus = mappedStatus;
        }
        await sb.from("Order").update(updatePayload).eq("id", order.id);
        Object.assign(order, updatePayload);
      } catch {
        // Non-fatal: return last stored tracking state
      }
    }

    return NextResponse.json(serializeOrderRow(order as Record<string, unknown>), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Could not load tracking",
      },
      { status: 500 }
    );
  }
}
