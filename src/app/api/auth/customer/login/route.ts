import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { issueCustomerTokens } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

const GENERIC_ERROR = "Invalid mobile number or Date of Birth. Please try again.";

export async function POST(req: NextRequest) {
  try {
    const { phone, password, dob } = (await req.json()) as {
      phone?: string;
      password?: string;
      dob?: string;
    };
    const cleanPhone = (phone ?? "").replace(/\D/g, "").slice(-10);
    const cleanPassword = (password ?? "").trim();

    if (!/^[6-9]\d{9}$/.test(cleanPhone) || !/^\d{6}$/.test(cleanPassword)) {
      return NextResponse.json(
        { message: "Valid 10-digit mobile number and Date of Birth required" },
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
      const minsLeft = Math.max(
        1,
        Math.ceil((new Date(customer.lockedUntil).getTime() - Date.now()) / 60000)
      );
      return NextResponse.json(
        {
          message: `Account temporarily locked after 5 wrong attempts. Try again in ${minsLeft} minute(s).`,
        },
        { status: 423 }
      );
    }

    const stored = String(customer.dobHash || "");
    const isBcrypt = /^\$2[aby]\$\d+\$/.test(stored);
    let match = isBcrypt
      ? await bcrypt.compare(cleanPassword, stored)
      : cleanPassword === stored;
    if (!match && dob) {
      const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
      if (isoMatch) {
        const slashDob = `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
        match = isBcrypt
          ? await bcrypt.compare(slashDob, stored)
          : slashDob === stored;
      }
    }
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
      .update({
        failedAttempts: 0,
        lockedUntil: null,
        ...(isBcrypt ? { dobHash: cleanPassword } : {}),
      })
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
