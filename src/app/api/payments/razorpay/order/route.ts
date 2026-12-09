import { NextRequest, NextResponse } from "next/server";
import { computeOrderQuote, QuoteItemInput } from "@/lib/server/domain";

export async function POST(req: NextRequest) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID || "";
    const keySecret = process.env.RAZORPAY_KEY_SECRET || "";

    if (!keyId || !keySecret || keyId.includes("xxxx")) {
      return NextResponse.json(
        {
          message:
            "Razorpay is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel Environment Variables.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      items?: QuoteItemInput[];
      couponCode?: string;
      customerPhone?: string;
    };

    const quote = await computeOrderQuote(body.items ?? [], body.couponCode);

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: quote.totalPaise,
        currency: "INR",
        receipt: `amn_rcpt_${Date.now()}`,
        notes: {
          couponCode: quote.appliedCoupon ?? "",
          customerPhone: (body.customerPhone ?? "").slice(-10),
        },
      }),
    });

    const rzpData = (await rzpRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!rzpRes.ok || !rzpData.id) {
      return NextResponse.json(
        {
          message:
            rzpData.error?.description ||
            "Failed to create Razorpay order",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      razorpayOrderId: rzpData.id,
      amountPaise: rzpData.amount ?? quote.totalPaise,
      currency: rzpData.currency ?? "INR",
      keyId,
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Could not initiate payment",
      },
      { status: 400 }
    );
  }
}

