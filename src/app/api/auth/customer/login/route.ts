import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { issueCustomerTokens } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

const GENERIC_ERROR = "Invalid credentials. Please check and try again.";

export async function POST(req: NextRequest) {
  try {
    const { phone, dob } = (await req.json()) as {
      phone?: string;
      dob?: string;
    };
    const cleanPhone = (phone ?? "").replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(cleanPhone) || !/^\d{2}\/\d{2}\/\d{4}$/.test(dob ?? "")) {
      return NextResponse.json(
        { message: "Valid 10-digit phone and DOB (DD/MM/YYYY) required" },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data: customer } = await sb
      .from("Customer")
      .select("*, addresses:Address(*)")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (!customer || !customer.dobHash) {
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }

    if (
      customer.lockedUntil &&
      new Date(customer.lockedUntil).getTime() > Date.now()
    ) {
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }

    const match = await bcrypt.compare(dob!, customer.dobHash);
    if (!match) {
      const nextAttempts = Number(customer.failedAttempts ?? 0) + 1;
      const shouldLock = nextAttempts >= 5;
      await sb
        .from("Customer")
        .update({
          failedAttempts: nextAttempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + 15 * 60 * 1000).toISOString()
            : null,
        })
        .eq("id", customer.id);
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }

    await sb
      .from("Customer")
      .update({ failedAttempts: 0, lockedUntil: null })
      .eq("id", customer.id);

    const tokens = issueCustomerTokens(customer.id);
    return NextResponse.json({
      ...tokens,
      user: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        role: "CUSTOMER",
        addresses: customer.addresses ?? [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}

