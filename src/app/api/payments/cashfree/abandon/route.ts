import { NextRequest, NextResponse } from "next/server";
import {
  completeCashfreePaidOrder,
  fetchCashfreeOrderStatus,
  getCashfreeCredentials,
  markCashfreePaymentIncomplete,
} from "@/lib/server/cashfree";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      orderId?: string;
      reason?: string;
      status?: "INCOMPLETE" | "FAILED";
    };
    const orderId = body.orderId?.trim();
    if (!orderId || !/^AMNCF_[A-Za-z0-9_]+$/.test(orderId)) {
      return NextResponse.json({ message: "Valid orderId required" }, { status: 400 });
    }

    const sb = (await import("@/lib/server/supabase")).getSupabaseAdmin();
    const { data: existingSess } = await sb
      .from("PaymentSession")
      .select("id, status, orderId")
      .eq("cashfreeOrderId", orderId)
      .maybeSingle();

    if (!existingSess || existingSess.orderId || existingSess.status === "PAID") {
      return NextResponse.json({ ok: true, status: existingSess?.status || "IGNORED" });
    }

    const cf = getCashfreeCredentials();
    if (cf.configured) {
      try {
        const remote = await fetchCashfreeOrderStatus(orderId);
        if (remote.orderStatus === "PAID") {
          const order = await completeCashfreePaidOrder({
            cashfreeOrderId: orderId,
            cfPaymentId: remote.cfPaymentId,
          });
          return NextResponse.json({ status: "PAID", order });
        }
      } catch {
        // Proceed cleanly to mark incomplete when gateway check isn't PAID
      }
    }

    await markCashfreePaymentIncomplete({
      cashfreeOrderId: orderId,
      status: body.status === "FAILED" ? "FAILED" : "INCOMPLETE",
      reason: body.reason || "Customer exited payment before completion",
    });

    return NextResponse.json({ ok: true, status: body.status || "INCOMPLETE" });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to log abandonment" },
      { status: 400 }
    );
  }
}

