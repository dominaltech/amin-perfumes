import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { getCashfreeCredentials } from "@/lib/server/cashfree";
import {
  computeOrderQuote,
  paiseToRupees,
  QuoteItemInput,
} from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { notifyAdminPaymentEvent } from "@/lib/server/web-push";

export async function POST(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json(
        {
          message:
            "Please create an account or sign in before placing an order.",
        },
        { status: 401 }
      );
    }

    const cf = getCashfreeCredentials();
    if (!cf.configured) {
      return NextResponse.json(
        {
          message: cf.isTestKey
            ? "Payment gateway sandbox keys are disabled. Configure Production credentials."
            : "Payment gateway is not configured yet.",
        },
        { status: 503 }
      );
    }

    const body = (await req.json()) as {
      customerName: string;
      customerPhone: string;
      couponCode?: string;
      address: {
        id?: string;
        label?: string;
        recipientName?: string;
        phone?: string;
        line1: string;
        line2?: string;
        city: string;
        state: string;
        pincode: string;
        isDefault?: boolean;
      };
      items: QuoteItemInput[];
    };

    const cleanPhone = (body.customerPhone ?? "").replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone) || !body.customerName?.trim()) {
      return NextResponse.json(
        { message: "Valid customer name and 10-digit mobile number required" },
        { status: 400 }
      );
    }

    const cleanPin = (body.address?.pincode ?? "").replace(/\D/g, "");
    if (
      !body.address?.line1?.trim() ||
      !body.address?.city?.trim() ||
      !body.address?.state?.trim() ||
      !/^\d{6}$/.test(cleanPin)
    ) {
      return NextResponse.json(
        {
          message:
            "Complete shipping address, city, state, and 6-digit pincode are compulsory.",
        },
        { status: 400 }
      );
    }

    const quote = await computeOrderQuote(body.items ?? [], body.couponCode, {
      pincode: cleanPin,
      state: body.address.state,
      checkServiceability: true,
    });
    const sb = getSupabaseAdmin();
    const finalCustomerId = customerId;

    // Save delivery address cleanly to Address book if not already present
    const { data: existingAddrs } = await sb
      .from("Address")
      .select("id, line1, pincode")
      .eq("customerId", customerId);

    const normalizedLine1 = body.address.line1.trim().toLowerCase();
    const normalizedPin = body.address.pincode.trim();
    const alreadySaved = (existingAddrs ?? []).some(
      (a) =>
        String(a.line1 || "").trim().toLowerCase() === normalizedLine1 &&
        String(a.pincode || "").trim() === normalizedPin
    );

    if (!alreadySaved) {
      await sb.from("Address").insert({
        customerId,
        label: body.address.label || "Home",
        recipientName:
          body.address.recipientName?.trim() || body.customerName.trim(),
        phone: (body.address.phone || cleanPhone).replace(/\D/g, "").slice(-10),
        line1: body.address.line1.trim(),
        line2: body.address.line2?.trim() || null,
        city: body.address.city.trim(),
        state: body.address.state?.trim() || "Maharashtra",
        pincode: normalizedPin,
        isDefault: (existingAddrs ?? []).length === 0,
      });
    }

    const cashfreeOrderId = `AMNCF_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const rawOrigin =
      req.headers.get("origin") ||
      (req.headers.get("host") ? `https://${req.headers.get("host")}` : "");
    const origin =
      rawOrigin && rawOrigin.startsWith("https://")
        ? rawOrigin.replace(/\/+$/, "")
        : "https://aminperfumes.in";

    const orderAmountRupees = Number((quote.totalPaise / 100).toFixed(2));

    const cfRes = await fetch(`${cf.baseUrl}/orders`, {
      method: "POST",
      headers: {
        "x-api-version": "2023-08-01",
        "x-client-id": cf.appId,
        "x-client-secret": cf.secretKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        order_id: cashfreeOrderId,
        order_amount: orderAmountRupees,
        order_currency: "INR",
        customer_details: {
          customer_id: String(customerId).slice(0, 48),
          customer_name: body.customerName.trim(),
          customer_phone: cleanPhone,
          customer_email: `${cleanPhone}@customers.aminperfumes.in`,
        },
        order_meta: {
          return_url: `${origin}/order-success?order_id={order_id}`,
          notify_url: `${origin}/api/payments/cashfree/webhook`,
        },
        order_note: quote.appliedCoupon
          ? `AMIN Perfumes Order (Coupon ${quote.appliedCoupon})`
          : "AMIN Perfumes Online Order",
      }),
    });

    const cfData = (await cfRes.json().catch(() => ({}))) as {
      order_id?: string;
      cf_order_id?: string | number;
      payment_session_id?: string;
      message?: string;
    };

    if (!cfRes.ok || !cfData.payment_session_id) {
      return NextResponse.json(
        {
          message:
            cfData.message || "Failed to initialize Cashfree payment session",
        },
        { status: 502 }
      );
    }

    const nowIso = new Date().toISOString();
    await sb.from("PaymentSession").insert({
      cashfreeOrderId,
      cfOrderId: cfData.cf_order_id ? String(cfData.cf_order_id) : null,
      paymentSessionId: cfData.payment_session_id,
      customerId,
      customerName: body.customerName.trim(),
      customerPhone: cleanPhone,
      shippingAddress: {
        ...body.address,
        recipientName:
          body.address.recipientName?.trim() || body.customerName.trim(),
        phone: cleanPhone,
      },
      items: body.items,
      couponCode: quote.appliedCoupon,
      subtotalPaise: quote.subtotalPaise,
      discountPaise: quote.discountPaise,
      deliveryPaise: quote.deliveryPaise,
      totalPaise: quote.totalPaise,
      shippingQuote: quote.shippingQuote ?? null,
      status: "STARTED",
      notifiedStartedAt: nowIso,
    });

    const addrParts = [
      body.address.line1?.trim(),
      body.address.line2?.trim(),
      body.address.city?.trim(),
      body.address.state?.trim(),
      normalizedPin,
    ].filter(Boolean);
    const fullAddress = addrParts.join(", ");

    const reqVariantIds = Array.from(
      new Set((body.items ?? []).map((i) => i.variantId).filter(Boolean))
    );
    let itemsSummary = `${body.items.length} item(s)`;
    if (reqVariantIds.length > 0) {
      const { data: vRows } = await sb
        .from("Variant")
        .select("id, mlSize, product:Product(name)")
        .in("id", reqVariantIds);
      const vMap = new Map<string, { name: string; ml: string }>();
      for (const v of vRows ?? []) {
        const prod = v.product as { name?: string } | null;
        vMap.set(String(v.id), {
          name: prod?.name || "Fragrance",
          ml: String(v.mlSize || ""),
        });
      }
      const parts = (body.items ?? []).map((it) => {
        const meta = vMap.get(it.variantId);
        return meta
          ? `${meta.name} (${meta.ml}) x${it.qty}`
          : `Item x${it.qty}`;
      });
      if (parts.length > 0) itemsSummary = parts.join(", ");
    }

    const amountRs = paiseToRupees(quote.totalPaise);
    await notifyAdminPaymentEvent({
      type: "PAYMENT_STARTED",
      title: `Payment Pending — ₹${amountRs.toLocaleString("en-IN")}`,
      body: `${body.customerName.trim()} (+91 ${cleanPhone}) opened checkout • ${itemsSummary} • Address: ${fullAddress}`,
      url: "/orders",
      cashfreeOrderId,
      customerName: body.customerName.trim(),
      customerPhone: cleanPhone,
      amountPaise: quote.totalPaise,
    });

    return NextResponse.json({
      orderId: cashfreeOrderId,
      cfOrderId: cfData.cf_order_id ? String(cfData.cf_order_id) : undefined,
      paymentSessionId: cfData.payment_session_id,
      mode: cf.mode,
      amountPaise: quote.totalPaise,
      deliveryPaise: quote.deliveryPaise,
      shippingQuote: quote.shippingQuote,
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : "Could not initialize Cashfree checkout",
      },
      { status: 400 }
    );
  }
}
