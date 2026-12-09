import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || "";
    if (!webhookSecret || webhookSecret.includes("xxxx")) {
      return NextResponse.json(
        { message: "RAZORPAY_WEBHOOK_SECRET not configured" },
        { status: 503 }
      );
    }

    const signature = req.headers.get("x-razorpay-signature") || "";
    const rawBody = await req.text();

    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return NextResponse.json(
        { message: "Invalid webhook signature" },
        { status: 400 }
      );
    }

    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string } };
        refund?: { entity?: { payment_id?: string } };
      };
    };

    const sb = getSupabaseAdmin();
    const paymentEntity = event.payload?.payment?.entity;

    if (event.event === "payment.captured" && paymentEntity?.order_id) {
      await sb
        .from("Order")
        .update({
          paymentStatus: "PAID",
          razorpayPaymentId: paymentEntity.id ?? null,
          updatedAt: new Date().toISOString(),
        })
        .eq("razorpayOrderId", paymentEntity.order_id);
    } else if (event.event === "payment.failed" && paymentEntity?.order_id) {
      await sb
        .from("Order")
        .update({
          paymentStatus: "FAILED",
          updatedAt: new Date().toISOString(),
        })
        .eq("razorpayOrderId", paymentEntity.order_id)
        .eq("paymentStatus", "PENDING");
    } else if (
      event.event === "refund.processed" &&
      event.payload?.refund?.entity?.payment_id
    ) {
      const { data: ord } = await sb
        .from("Order")
        .select("id")
        .eq("razorpayPaymentId", event.payload.refund.entity.payment_id)
        .maybeSingle();

      if (ord) {
        await sb.rpc("update_order_status_tx", {
          p_order_id: ord.id,
          p_next_status: "CANCELLED",
          p_user_id: null,
          p_mark_refunded: true,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Webhook error" },
      { status: 400 }
    );
  }
}

