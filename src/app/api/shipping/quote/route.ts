import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { computeOrderQuote, paiseToRupees, QuoteItemInput } from "@/lib/server/domain";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req) ?? undefined;
    const body = (await req.json()) as {
      pincode?: string;
      state?: string;
      couponCode?: string;
      items?: QuoteItemInput[];
    };

    const cleanPin = (body.pincode ?? "").replace(/\D/g, "").slice(0, 6);
    if (!/^\d{6}$/.test(cleanPin)) {
      return NextResponse.json(
        { message: "Valid 6-digit pincode is required" },
        { status: 400 }
      );
    }
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { message: "Cart items are required for shipping quote" },
        { status: 400 }
      );
    }

    const quote = await computeOrderQuote(body.items, body.couponCode, {
      pincode: cleanPin,
      state: body.state,
      checkServiceability: true,
      customerId,
    });

    return NextResponse.json(
      {
        serviceable: quote.shippingQuote.serviceable,
        subtotal: paiseToRupees(quote.subtotalPaise),
        discount: paiseToRupees(quote.discountPaise),
        couponDiscount: paiseToRupees(quote.couponDiscountPaise),
        discoveryDiscount: paiseToRupees(quote.discoveryDiscountPaise),
        discoveryRewardApplied: quote.discoveryRewardApplied,
        deliveryCharge: paiseToRupees(quote.deliveryPaise),
        total: paiseToRupees(quote.totalPaise),
        minDays: quote.shippingQuote.minDays,
        maxDays: quote.shippingQuote.maxDays,
        estimatedDelivery: quote.shippingQuote.estimatedDelivery,
        pinCity: quote.shippingQuote.pinCity ?? null,
        pinState: quote.shippingQuote.pinState ?? null,
        source: quote.shippingQuote.source,
        note: quote.shippingQuote.note ?? null,
        parcel: quote.parcel,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not fetch shipping rate";
    const unserviceable =
      message.startsWith("Delivery is not available to pincode") ||
      message.startsWith("Pincode ") ||
      message.startsWith("Valid 6-digit");
    return NextResponse.json(
      {
        serviceable: !unserviceable,
        message,
      },
      { status: unserviceable ? 200 : 400 }
    );
  }
}
