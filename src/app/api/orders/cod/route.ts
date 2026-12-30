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
    });

    const codExtraPaise = rupeesToPaise(
      Math.max(0, Number(settings.codExtraCharge ?? 0))
    );
    const codTotalPaise = quote.totalPaise + codExtraPaise;

    const orderNo = `AMN-${new Date().getFullYear()}-${Math.floor(
      1000 + Math.random() * 9000
    )}-${Math.floor(100 + Math.random() * 900)}`;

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

    const { data: createdOrder, error: orderErr } = await sb
      .from("Order")
      .insert({
        orderNo,
        customerId,
        subtotalPaise: quote.subtotalPaise,
        discountPaise: quote.discountPaise,
        couponCode: quote.appliedCoupon ?? null,
        deliveryPaise: quote.deliveryPaise,
        totalPaise: codTotalPaise,
        paymentStatus: "PENDING",
        paymentMode: "COD",
        advancePaidPaise: 0,
        codBalancePaise: codTotalPaise,
        orderStatus: "CONFIRMED",
        shippingAddress: addr,
        shippingProvider: "SHIPPRIME",
      })
      .select("id, orderNo")
      .single();

    if (orderErr || !createdOrder) {
      return NextResponse.json(
        { message: orderErr?.message || "Failed to create COD order" },
        { status: 500 }
      );
    }

    const variantIds = body.items.map((it) => it.variantId);
    const { data: variants } = await sb
      .from("Variant")
      .select("id, mlSize, sku, pricePaise, product:Product(name)")
      .in("id", variantIds);

    const variantMap = new Map((variants ?? []).map((v) => [v.id, v]));
    const itemsToInsert = body.items.map((it) => {
      const v = variantMap.get(it.variantId);
      const prod = v?.product as { name?: string } | null;
      return {
        orderId: createdOrder.id,
        variantId: it.variantId,
        productName: prod?.name ?? "Product",
        mlSize: v?.mlSize ?? "Standard",
        sku: v?.sku ?? "",
        qty: it.qty,
        unitPricePaise: Number(v?.pricePaise ?? 0),
      };
    });
    await sb.from("OrderItem").insert(itemsToInsert);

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
