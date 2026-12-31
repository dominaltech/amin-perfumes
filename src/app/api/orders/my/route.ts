import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { paiseToRupees, serializeOrderRow } from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const sb = getSupabaseAdmin();
    const [ordersRes, attemptsRes] = await Promise.all([
      sb
        .from("Order")
        .select(
          "*, customer:Customer!Order_customerId_fkey(name, phone), items:OrderItem(*, variant:Variant(productId, product:Product(id, brand, images)))"
        )
        .eq("customerId", customerId)
        .order("createdAt", { ascending: false }),
      sb
        .from("PaymentSession")
        .select("*")
        .eq("customerId", customerId)
        .is("orderId", null)
        .order("createdAt", { ascending: false })
        .limit(20),
    ]);

    if (ordersRes.error) {
      return NextResponse.json(
        { message: ordersRes.error.message },
        { status: 500 }
      );
    }

    const completedOrders = (ordersRes.data ?? []).map((row) =>
      serializeOrderRow(row as Record<string, unknown>)
    );

    const sessions = attemptsRes.data ?? [];
    const attemptVariantIds = Array.from(
      new Set(
        sessions.flatMap((s) =>
          Array.isArray(s.items)
            ? (s.items as Array<{ variantId?: string }>)
                .map((i) => i.variantId)
                .filter((id): id is string => Boolean(id))
            : []
        )
      )
    );

    const variantMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        brand: string;
        image: string;
        mlSize: string;
        sku: string;
        unitPrice: number;
      }
    >();

    if (attemptVariantIds.length > 0) {
      const { data: varRows } = await sb
        .from("Variant")
        .select(
          "id, mlSize, sku, pricePaise, productId, product:Product(name, brand, images)"
        )
        .in("id", attemptVariantIds);

      for (const v of varRows ?? []) {
        const prod = Array.isArray(v.product) ? v.product[0] : v.product;
        variantMap.set(v.id, {
          productId: v.productId ?? "",
          productName: prod?.name ?? "Signature Fragrance",
          brand: prod?.brand ?? "AMIN Perfumes",
          image: prod?.images?.[0] ?? "",
          mlSize: v.mlSize ?? "",
          sku: v.sku ?? "",
          unitPrice: paiseToRupees(Number(v.pricePaise ?? 0)),
        });
      }
    }

    const incompleteOrders = sessions.map((s) => {
      const rawItems = Array.isArray(s.items)
        ? (s.items as Array<{ variantId: string; qty: number }>)
        : [];
      const addr = (s.shippingAddress ?? {}) as Record<string, unknown>;
      const sessionStatus = String(s.status || "INCOMPLETE").toUpperCase() as
        | "STARTED"
        | "INCOMPLETE"
        | "FAILED";

      return {
        id: `attempt-${s.id}`,
        orderNo: s.cashfreeOrderId,
        customerId: s.customerId,
        customerName: s.customerName ?? "",
        customerPhone: s.customerPhone ?? "",
        items: rawItems.map((ri) => {
          const info = variantMap.get(ri.variantId);
          return {
            productId: info?.productId ?? "",
            variantId: ri.variantId,
            productName: info?.productName ?? "AMIN Fragrance",
            brand: info?.brand ?? "AMIN",
            image: info?.image ?? "",
            mlSize: info?.mlSize ?? "",
            sku: info?.sku ?? "",
            qty: Number(ri.qty ?? 1),
            unitPrice: info?.unitPrice ?? 0,
          };
        }),
        subtotal: paiseToRupees(Number(s.subtotalPaise ?? 0)),
        discount: paiseToRupees(Number(s.discountPaise ?? 0)),
        couponCode: s.couponCode ?? undefined,
        deliveryCharge: paiseToRupees(Number(s.deliveryPaise ?? 0)),
        total: paiseToRupees(Number(s.totalPaise ?? 0)),
        paymentStatus: "FAILED",
        razorpayOrderId: s.cashfreeOrderId ?? "",
        razorpayPaymentId: s.cfPaymentId ?? undefined,
        orderStatus: "CANCELLED",
        address: addr,
        createdAt: s.createdAt,
        timeline: [
          {
            status: "PLACED",
            label:
              sessionStatus === "FAILED"
                ? "Payment Failed — Order Not Complete"
                : "Order Not Complete (Payment Pending / Closed)",
            timestamp: s.createdAt,
            note:
              s.failureReason ||
              "Payment was not completed. No order was placed.",
            completed: false,
          },
        ],
        isIncompleteAttempt: true,
        attemptStatus: sessionStatus,
        failureReason:
          s.failureReason ||
          "Payment was not completed before leaving checkout.",
      };
    });

    const combined = [...incompleteOrders, ...completedOrders].sort(
      (a, b) =>
        new Date(String(b.createdAt)).getTime() -
        new Date(String(a.createdAt)).getTime()
    );

    return NextResponse.json(combined);
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load orders" },
      { status: 500 }
    );
  }
}
