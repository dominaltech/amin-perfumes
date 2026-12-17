import { NextRequest, NextResponse } from "next/server";
import {
  completeCashfreePaidOrder,
  fetchCashfreeOrderStatus,
  markCashfreePaymentIncomplete,
} from "@/lib/server/cashfree";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { orderId?: string };
    const orderId = body.orderId?.trim();
    if (!orderId) {
      return NextResponse.json(
        { message: "Cashfree orderId is required" },
        { status: 400 }
      );
    }

    const cfStatus = await fetchCashfreeOrderStatus(orderId);

    if (cfStatus.orderStatus === "PAID") {
      const order = await completeCashfreePaidOrder({
        cashfreeOrderId: orderId,
        cfPaymentId: cfStatus.cfPaymentId,
      });
      return NextResponse.json({ status: "PAID", order });
    }

    const isFailed =
      cfStatus.paymentStatus === "FAILED" ||
      cfStatus.orderStatus === "TERMINATED" ||
      cfStatus.orderStatus === "EXPIRED";

    const reason =
      cfStatus.failureReason ||
      (cfStatus.orderStatus === "EXPIRED"
        ? "Payment session expired"
        : "Customer did not complete payment");

    await markCashfreePaymentIncomplete({
      cashfreeOrderId: orderId,
      status: isFailed ? "FAILED" : "INCOMPLETE",
      reason,
    });

    return NextResponse.json(
      {
        status: isFailed ? "FAILED" : "INCOMPLETE",
        message: reason,
        orderId,
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : "Cashfree payment verification failed",
      },
      { status: 400 }
    );
  }
}

