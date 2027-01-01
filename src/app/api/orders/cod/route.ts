import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import {
  computeOrderQuote,
  getPublicSettings,
  paiseToRupees,
  rupeesToPaise,
  saveCustomerAddressIfNew,
  syncCustomerDiscoveryRewardOnOrder,
  QuoteItemInput,
} from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { createShipprimeOrderForOrder } from "@/lib/server/shipprime";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as {
      items?: QuoteItemInput[];
      couponCode?: string;
      address?: Record<string, unknown>;
    };

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { message: "Cart items are required" },
        { status: 400 }
      );
    }

    const addr = body.address ?? {};
    const pincode = String(addr.pincode ?? "")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!/^\d{6}$/.test(pincode)) {
      return NextResponse.json(
        { message: "Valid 6-digit delivery pincode is required" },
        { status: 400 }
      );
    }

    const settings = await getPublicSettings();
    if (settings.codEnabled === false) {
      return NextResponse.json(
        { message: "Cash on Delivery is currently disabled" },
        { status: 400 }
      );
    }

    const codAdvancePaise = rupeesToPaise(
      Math.max(0, Number(settings.codAdvanceAmount ?? 0))
    );
    if (codAdvancePaise > 0) {
      return NextResponse.json(
        {
          message: `An online advance of ₹${paiseToRupees(
            codAdvancePaise
          )} is required to confirm COD orders.`,
        },
        { status: 400 }
      );
    }

    const quote = await computeOrderQuote(body.items, body.couponCode, {
      pincode,
      state: String(addr.state ?? ""),
      checkServiceability: true,
      customerId,
      paymentMode: "COD",
    });

    const codExtraPaise = rupeesToPaise(
      Math.max(0, Number(settings.codExtraCharge ?? 0))
    );
    const codTotalPaise = quote.totalPaise + codExtraPaise;

    const sb = getSupabaseAdmin();
    await saveCustomerAddressIfNew(customerId, {
      label: String(addr.label || "Home"),
      recipientName: String(addr.recipientName || "").trim(),
      phone: String(addr.phone || "").trim(),
      line1: String(addr.line1 || "").trim(),
      line2: addr.line2 ? String(addr.line2).trim() : undefined,
      city: String(addr.city || "").trim(),
      state: String(addr.state || "").trim(),
      pincode,
    });

    const { data: orderId, error: rpcErr } = await sb.rpc(
      "create_online_order_tx",
      {
        p_customer_id: customerId,
        p_customer_name:
          String(addr.recipientName || "").trim() || "Customer",
        p_items: body.items,
        p_coupon_code: quote.appliedCoupon ?? null,
        p_delivery_paise: quote.deliveryPaise,
        p_subtotal_paise: quote.subtotalPaise,
        p_discount_paise: quote.discountPaise,
        p_total_paise: codTotalPaise,
        p_payment_status: "PENDING",
        p_razorpay_order_id: null,
        p_razorpay_payment_id: null,
        p_shipping_address: addr,
      }
    );

    if (rpcErr || !orderId) {
      return NextResponse.json(
        { message: rpcErr?.message || "Failed to place COD order" },
        { status: 400 }
      );
    }

    const { data: createdOrder } = await sb
      .from("Order")
      .update({
        paymentMode: "COD",
        advancePaidPaise: 0,
        codBalancePaise: codTotalPaise,
        orderStatus: "CONFIRMED",
        shippingProvider: "SHIPPRIME",
        courierName: quote.shippingQuote.courierName ?? null,
        shipprimeZone: quote.shippingQuote.zone ?? null,
        estimatedDelivery: quote.shippingQuote.estimatedDelivery ?? null,
        packageWeightKg: quote.parcel?.weightKg ?? null,
        packageLengthCm: quote.parcel?.lengthCm ?? null,
        packageBreadthCm: quote.parcel?.breadthCm ?? null,
        packageHeightCm: quote.parcel?.heightCm ?? null,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", String(orderId))
      .select("id, orderNo")
      .single();

    if (!createdOrder) {
      return NextResponse.json(
        { message: "Order created but confirmation metadata failed" },
        { status: 500 }
      );
    }

    try {
      await syncCustomerDiscoveryRewardOnOrder({
        customerId,
        orderId: createdOrder.id,
        purchasedHasDiscoverySet: quote.purchasedHasDiscoverySet,
        redeemedDiscoveryDiscountPaise: quote.discoveryDiscountPaise,
      });
    } catch (rewErr) {
      console.error("[COD] Discovery reward sync error:", rewErr);
    }

    if (settings.shipprimeAutoCreateOrder !== false) {
      try {
        await createShipprimeOrderForOrder(createdOrder.id);
      } catch (spErr) {
        console.error("[COD] Auto ShipPrime create failed:", spErr);
      }
    }

    return NextResponse.json({
      orderId: createdOrder.id,
      orderNo: createdOrder.orderNo,
      total: paiseToRupees(codTotalPaise),
      paymentMode: "COD",
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Could not place COD order",
      },
      { status: 500 }
    );
  }
}
