import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { message: "Legacy Razorpay checkout is retired. Use Cashfree checkout." },
    { status: 410 }
  );
}
