import { NextRequest, NextResponse } from "next/server";
import { issueCustomerTokens } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { recordWebsiteCustomerActivity } from "@/lib/server/websiteCustomer";

export async function POST(req: NextRequest) {
  try {
    const { name, phone, password, dob } = (await req.json()) as {
      name?: string;
      phone?: string;
      password?: string;
      dob?: string;
    };
    const cleanPhone = (phone ?? "").replace(/\D/g, "").slice(-10);
    const cleanPassword = (password ?? "").trim();

    if (
      !name?.trim() ||
      !/^[6-9]\d{9}$/.test(cleanPhone) ||
      !/^\d{6}$/.test(cleanPassword)
    ) {
      return NextResponse.json(
        {
          message:
            "Full name, 10-digit mobile number, and Date of Birth are required",
        },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data: existing } = await sb
      .from("Customer")
      .select("*")
      .eq("phone", cleanPhone)
      .maybeSingle();

    if (existing && existing.dobHash) {
      return NextResponse.json(
        {
          message:
            "An account with this mobile number already exists. Please sign in.",
        },
        { status: 409 }
      );
    }

    const passwordHash = cleanPassword;
    const { data: saved, error } = existing
      ? await sb
          .from("Customer")
          .update({
            name: name.trim(),
            dobHash: passwordHash,
            failedAttempts: 0,
            lockedUntil: null,
            updatedAt: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .select("*, addresses:Address(*)")
          .single()
      : await sb
          .from("Customer")
          .insert({
            name: name.trim(),
            phone: cleanPhone,
            dobHash: passwordHash,
            failedAttempts: 0,
            lockedUntil: null,
          })
          .select("*, addresses:Address(*)")
          .single();

    if (error || !saved) {
      return NextResponse.json(
        { message: error?.message ?? "Registration failed" },
        { status: 500 }
      );
    }

    await recordWebsiteCustomerActivity(sb, {
      customerId: saved.id,
      name: saved.name,
      phone: cleanPhone,
      dobCode: cleanPassword,
      dob,
      action: "REGISTER",
    });

    const tokens = issueCustomerTokens(saved.id);
    return NextResponse.json({
      ...tokens,
      user: {
        id: saved.id,
        name: saved.name,
        phone: saved.phone,
        dobSet: true,
        joinedAt: saved.createdAt,
        role: "CUSTOMER",
        addresses: saved.addresses ?? [],
        onlineOrdersCount: 0,
        offlineBillsCount: 0,
        totalSpend: 0,
        discoveryRewardUnlocked: Boolean(saved.discoveryRewardUnlocked),
        discoveryRewardRedeemed: Boolean(saved.discoveryRewardRedeemed),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
