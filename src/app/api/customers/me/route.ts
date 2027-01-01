import { NextRequest, NextResponse } from "next/server";
import { getAuthCustomerId } from "@/lib/server/auth";
import { paiseToRupees } from "@/lib/server/domain";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const sb = getSupabaseAdmin();
    const { data: c, error } = await sb
      .from("Customer")
      .select(
        "*, addresses:Address(*), orders:Order!Order_customerId_fkey(totalPaise, orderStatus), bills:Bill(totalPaise, isCancelled)"
      )
      .eq("id", customerId)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { message: error.message || "Failed to load customer profile" },
        { status: 500 }
      );
    }

    if (!c) {
      return NextResponse.json({ message: "Customer not found" }, { status: 404 });
    }

    const orders = (c.orders ?? []) as Array<{
      totalPaise: number;
      orderStatus: string;
    }>;
    const bills = (c.bills ?? []) as Array<{
      totalPaise: number;
      isCancelled: boolean;
    }>;
    const onlineSpend = orders
      .filter((o) => o.orderStatus !== "CANCELLED")
      .reduce((s, o) => s + Number(o.totalPaise ?? 0), 0);
    const offlineSpend = bills
      .filter((b) => !b.isCancelled)
      .reduce((s, b) => s + Number(b.totalPaise ?? 0), 0);

    const addresses = ((c.addresses ?? []) as Array<Record<string, unknown>>)
      .slice()
      .sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));

    const unlockedAtRaw = c.discoveryRewardUnlockedAt
      ? String(c.discoveryRewardUnlockedAt)
      : null;
    const unlockedAtMs = unlockedAtRaw ? new Date(unlockedAtRaw).getTime() : NaN;
    const expiresAt = Number.isFinite(unlockedAtMs)
      ? new Date(unlockedAtMs + 30 * 24 * 60 * 60 * 1000).toISOString()
      : null;
    const isExpired = expiresAt ? Date.now() > Date.parse(expiresAt) : false;

    return NextResponse.json({
      id: c.id,
      name: c.name,
      phone: c.phone,
      dobSet: Boolean(c.dobHash),
      joinedAt: c.createdAt,
      addresses,
      onlineOrdersCount: orders.length,
      offlineBillsCount: bills.length,
      totalSpend: paiseToRupees(onlineSpend + offlineSpend),
      discoveryRewardUnlocked: Boolean(c.discoveryRewardUnlocked) && !isExpired,
      discoveryRewardRedeemed: Boolean(c.discoveryRewardRedeemed),
      discoveryRewardUnlockedAt: unlockedAtRaw,
      discoveryRewardExpiresAt: expiresAt,
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load profile" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const customerId = getAuthCustomerId(req);
    if (!customerId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    const body = (await req.json()) as { name?: string };
    const cleanName = String(body.name ?? "").trim().slice(0, 80);
    if (!cleanName) {
      return NextResponse.json(
        { message: "Please enter a valid name." },
        { status: 400 }
      );
    }
    const sb = getSupabaseAdmin();
    const { data: updated, error } = await sb
      .from("Customer")
      .update({
        name: cleanName,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", customerId)
      .select("id, name, phone")
      .single();
    if (error || !updated) {
      return NextResponse.json(
        { message: error?.message ?? "Failed to update profile" },
        { status: 400 }
      );
    }
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to update profile" },
      { status: 500 }
    );
  }
}

