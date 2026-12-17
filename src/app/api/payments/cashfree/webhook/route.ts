import { NextRequest, NextResponse } from "next/server";
import {
  completeCashfreePaidOrder,
  getCashfreeCredentials,
  markCashfreePaymentIncomplete,
  verifyCashfreeWebhookSignature,
} from "@/lib/server/cashfree";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { notifyAdminPaymentEvent } from "@/lib/server/web-push";

export const dynamic = "force-dynamic";

export async function GET() {
  const cf = getCashfreeCredentials();
  return NextResponse.json({
    ok: true,
    gateway: "cashfree",
    mode: "production",
    configured: cf.configured,
    endpoint: "/api/payments/cashfree/webhook",
  });
}

export async function POST(req: NextRequest) {
  try {
    const cf = getCashfreeCredentials();
    if (!cf.configured) {
      return NextResponse.json(
        { message: "Cashfree Production secret is not configured" },
        { status: 503 }
      );
    }

    const signature = (req.headers.get("x-webhook-signature") || "").trim();
    const timestamp = (req.headers.get("x-webhook-timestamp") || "").trim();
    const rawBody = await req.text();

    if (
      !verifyCashfreeWebhookSignature(
        rawBody,
        timestamp,
        signature,
        cf.webhookSecret
      )
    ) {
      return NextResponse.json(
        { message: "Invalid Cashfree webhook signature" },
        { status: 400 }
      );
    }

    const event = (rawBody ? JSON.parse(rawBody) : {}) as {
      type?: string;
      event_time?: string;
      data?: {
        order?: { order_id?: string; order_amount?: number };
        payment?: {
          cf_payment_id?: string | number;
          payment_status?: string;
          payment_message?: string;
        };
        error_details?: {
          error_description?: string;
          error_reason?: string;
        };
        refund?: {
          cf_payment_id?: string | number;
          order_id?: string;
          refund_status?: string;
        };
        dispute?: {
          order_id?: string;
          dispute_status?: string;
          dispute_amount?: number;
        };
      };
    };

    const eventType = String(event.type || "").toUpperCase();
    const orderId = event.data?.order?.order_id?.trim();
    const cfPaymentId = event.data?.payment?.cf_payment_id
      ? String(event.data.payment.cf_payment_id)
      : undefined;

    // Dashboard "Test Webhook" ping or synthetic test events
    if (
      eventType === "TEST" ||
      (orderId && orderId.toLowerCase().startsWith("order_test"))
    ) {
      return NextResponse.json({ received: true, test: true });
    }

    if (eventType === "PAYMENT_SUCCESS_WEBHOOK" && orderId) {
      const sb = getSupabaseAdmin();
      const { data: session } = await sb
        .from("PaymentSession")
        .select("id")
        .eq("cashfreeOrderId", orderId)
        .maybeSingle();

      if (!session) {
        return NextResponse.json({
          received: true,
          ignored: "No matching checkout session for this order_id",
        });
      }

      await completeCashfreePaidOrder({
        cashfreeOrderId: orderId,
        cfPaymentId,
      });
    } else if (
      (eventType === "PAYMENT_FAILED_WEBHOOK" ||
        eventType === "PAYMENT_USER_DROPPED_WEBHOOK" ||
        eventType === "PAYMENT_CANCELLED_WEBHOOK") &&
      orderId
    ) {
      const reason =
        event.data?.error_details?.error_description ||
        event.data?.error_details?.error_reason ||
        event.data?.payment?.payment_message ||
        (eventType === "PAYMENT_FAILED_WEBHOOK"
          ? "Payment failed at bank/gateway"
          : "Customer exited before completing payment");
      await markCashfreePaymentIncomplete({
        cashfreeOrderId: orderId,
        status: eventType === "PAYMENT_FAILED_WEBHOOK" ? "FAILED" : "INCOMPLETE",
        reason,
      });
    } else if (
      eventType === "REFUND_STATUS_WEBHOOK" &&
      event.data?.refund?.refund_status === "SUCCESS"
    ) {
      const sb = getSupabaseAdmin();
      const refPaymentId = event.data.refund.cf_payment_id
        ? String(event.data.refund.cf_payment_id)
        : null;
      const refOrderId = event.data.refund.order_id?.trim() || orderId || null;

      let ord: { id: string } | null = null;
      if (refPaymentId) {
        const res = await sb
          .from("Order")
          .select("id")
          .eq("razorpayPaymentId", refPaymentId)
          .maybeSingle();
        ord = res.data;
      }
      if (!ord && refOrderId) {
        const res = await sb
          .from("Order")
          .select("id")
          .eq("razorpayOrderId", refOrderId)
          .maybeSingle();
        ord = res.data;
      }

      if (ord) {
        await sb.rpc("update_order_status_tx", {
          p_order_id: ord.id,
          p_next_status: "CANCELLED",
          p_user_id: null,
          p_mark_refunded: true,
        });
      }
    } else if (eventType === "PAYMENT_DISPUTE_WEBHOOK" && event.data?.dispute?.order_id) {
      const dOrderId = event.data.dispute.order_id;
      await notifyAdminPaymentEvent({
        type: "PAYMENT_FAILED",
        title: `Payment Dispute Update — ${dOrderId}`,
        body: `Cashfree dispute status: ${event.data.dispute.dispute_status || "UPDATED"}.`,
        url: "/orders",
        cashfreeOrderId: dOrderId,
      });
    }

    return NextResponse.json({ received: true, eventType });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Webhook error" },
      { status: 400 }
    );
  }
}

