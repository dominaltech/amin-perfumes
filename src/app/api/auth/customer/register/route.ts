import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { issueCustomerTokens } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const { name, phone, password } = (await req.json()) as {
      name?: string;
      phone?: string;
      password?: string;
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
            "Full name, 10-digit mobile number, and a 6-digit numeric password are required",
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

    const passwordHash = await bcrypt.hash(cleanPassword, 10);
    const { data: saved, error } = existing
      ? await sb
          .from("Customer")
          .update({
            name: name.trim(),
            dobHash: passwordHash,
            updatedAt: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .select("*, addresses:Address(*)")
          .single()
      : await sb
          .from("Customer")
          .insert({ name: name.trim(), phone: cleanPhone, dobHash: passwordHash })
          .select("*, addresses:Address(*)")
          .single();

    if (error || !saved) {
      return NextResponse.json(
        { message: error?.message ?? "Registration failed" },
        { status: 500 }
      );
    }

    const tokens = issueCustomerTokens(saved.id);
    return NextResponse.json({
      ...tokens,
      user: {
        id: saved.id,
        name: saved.name,
        phone: saved.phone,
        role: "CUSTOMER",
        addresses: saved.addresses ?? [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
