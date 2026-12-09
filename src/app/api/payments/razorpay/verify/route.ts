import bcrypt from "bcryptjs";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import {
  computeOrderQuote,
  QuoteItemInput,
  serializeOrderRow,
} from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";
    if (!keySecret || keySecret.includes("xxxx")) {
      return NextResponse.json(
        { message: "RAZORPAY_KEY_SECRET is not configured on the server." },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
      customerName: string;
      customerPhone: string;
      dob?: string;
      couponCode?: string;
      address: Record<string, unknown>;
      items: QuoteItemInput[];
    };

    if (
      !body.razorpay_order_id ||
      !body.razorpay_payment_id ||
      !body.razorpay_signature
    ) {
      return NextResponse.json(
        { message: "Missing Razorpay payment verification fields" },
        { status: 400 }
      );
    }

    const expectedSig = crypto
      .createHmac("sha256", keySecret)
      .update(`${body.razorpay_order_id}|${body.razorpay_payment_id}`)
      .digest("hex");

    const sigBuf = Buffer.from(body.razorpay_signature, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return NextResponse.json(
        { message: "Invalid Razorpay payment signature" },
        { status: 400 }
      );
    }

    const cleanPhone = (body.customerPhone ?? "").replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone) || !body.customerName?.trim()) {
      return NextResponse.json(
        { message: "Valid customer name and 10-digit phone required" },
        { status: 400 }
      );
    }

    const quote = await computeOrderQuote(body.items ?? [], body.couponCode);
    const sb = getSupabaseAdmin();

    const authCustomerId = getAuthCustomerId(req);
    let customerId = authCustomerId;

    if (!customerId) {
      const { data: existingCust } = await sb
        .from("Customer")
        .select("id")
        .eq("phone", cleanPhone)
        .maybeSingle();

      if (existingCust) {
        customerId = existingCust.id;
      } else {
        const dobHash = body.dob ? await bcrypt.hash(body.dob, 10) : null;
        const { data: createdCust, error: custErr } = await sb
          .from("Customer")
          .insert({
            name: body.customerName.trim(),
            phone: cleanPhone,
            dobHash,
          })
          .select("id")
          .single();
        if (custErr || !createdCust) {
          throw new Error(custErr?.message || "Failed to create customer");
        }
        customerId = createdCust.id;
      }
    }

    const { data: orderId, error: rpcErr } = await sb.rpc(
      "create_online_order_tx",
      {
        p_customer_id: customerId,
        p_customer_name: body.customerName.trim(),
        p_items: body.items,
        p_coupon_code: quote.appliedCoupon,
        p_delivery_paise: quote.deliveryPaise,
        p_subtotal_paise: quote.subtotalPaise,
        p_discount_paise: quote.discountPaise,
        p_total_paise: quote.totalPaise,
        p_payment_status: "PAID",
        p_razorpay_order_id: body.razorpay_order_id,
        p_razorpay_payment_id: body.razorpay_payment_id,
        p_shipping_address: body.address,
      }
    );

    if (rpcErr || !orderId) {
      return NextResponse.json(
        { message: rpcErr?.message || "Order creation failed" },
        { status: 400 }
      );
    }

    const { data: orderRow, error: fetchErr } = await sb
      .from("Order")
      .select(
        "*, customer:Customer(name, phone), items:OrderItem(*, variant:Variant(product:Product(brand, images)))"
      )
      .eq("id", orderId)
      .single();

    if (fetchErr || !orderRow) {
      return NextResponse.json(
        { message: fetchErr?.message || "Order created but could not fetch" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      serializeOrderRow(orderRow as Record<string, unknown>)
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Payment verification failed",
      },
      { status: 400 }
    );
  }
}

