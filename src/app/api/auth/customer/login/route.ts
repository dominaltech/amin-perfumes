import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { issueCustomerTokens } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { recordWebsiteCustomerActivity } from "@/lib/server/websiteCustomer";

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
    let { data: customer } = await sb
      .from("Customer")
      .select("*, addresses:Address(*)")
      .eq("phone", cleanPhone)
      .maybeSingle();

    // Fallback: if account was stored in WebsiteCustomer first, ensure Customer row exists
    if (!customer || !customer.dobHash) {
      const { data: webAcct } = await sb
        .from("WebsiteCustomer")
        .select("*")
        .eq("phone", cleanPhone)
        .maybeSingle();
      if (webAcct && webAcct.dobCode === cleanPassword) {
        if (customer) {
          const { data: synced } = await sb
            .from("Customer")
            .update({ dobHash: cleanPassword, updatedAt: new Date().toISOString() })
            .eq("id", customer.id)
            .select("*, addresses:Address(*)")
            .single();
          customer = synced;
        } else {
          const { data: created } = await sb
            .from("Customer")
            .insert({
              name: String(webAcct.name || "Customer").trim(),
              phone: cleanPhone,
              dobHash: cleanPassword,
            })
            .select("*, addresses:Address(*)")
            .single();
          customer = created;
        }
      }
    }

    if (!customer || !customer.dobHash) {
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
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
      return NextResponse.json({ message: GENERIC_ERROR }, { status: 401 });
    }

    await sb
      .from("Customer")
      .update({
        failedAttempts: 0,
        lockedUntil: null,
        ...(isBcrypt ? { dobHash: cleanPassword } : {}),
        updatedAt: new Date().toISOString(),
      })
      .eq("id", customer.id);

    await recordWebsiteCustomerActivity(sb, {
      customerId: customer.id,
      name: String(customer.name || "Customer"),
      phone: cleanPhone,
      dobCode: cleanPassword,
      dob,
      action: "LOGIN",
    });

    const unlockedAtRaw = customer.discoveryRewardUnlockedAt
      ? String(customer.discoveryRewardUnlockedAt)
      : null;
    const unlockedAtMs = unlockedAtRaw ? new Date(unlockedAtRaw).getTime() : NaN;
    const expiresAt = Number.isFinite(unlockedAtMs)
      ? new Date(unlockedAtMs + 30 * 24 * 60 * 60 * 1000).toISOString()
      : null;
    const rewardExpired = expiresAt ? Date.now() > Date.parse(expiresAt) : false;

    const tokens = issueCustomerTokens(customer.id);
    return NextResponse.json({
      ...tokens,
      user: {
        id: customer.id,
        name: customer.name,
        phone: customer.phone,
        dobSet: true,
        joinedAt: customer.createdAt,
        role: "CUSTOMER",
        addresses: customer.addresses ?? [],
        onlineOrdersCount: 0,
        offlineBillsCount: 0,
        totalSpend: 0,
        discoveryRewardUnlocked:
          Boolean(customer.discoveryRewardUnlocked) && !rewardExpired,
        discoveryRewardRedeemed: Boolean(customer.discoveryRewardRedeemed),
        discoveryRewardUnlockedAt: unlockedAtRaw,
        discoveryRewardExpiresAt: expiresAt,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
