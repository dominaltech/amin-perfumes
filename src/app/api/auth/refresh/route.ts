import { NextRequest, NextResponse } from "next/server";
import {
  getRefreshSecret,
  issueCustomerTokens,
  verifyJwt,
} from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const { refreshToken } = (await req.json()) as { refreshToken?: string };
    if (!refreshToken) {
      return NextResponse.json({ message: "Refresh token required" }, { status: 400 });
    }
    const decoded = verifyJwt(refreshToken, getRefreshSecret());
    if (!decoded || decoded.role !== "CUSTOMER") {
      return NextResponse.json({ message: "Invalid refresh token" }, { status: 401 });
    }
    const sb = getSupabaseAdmin();
    const { data: customer } = await sb
      .from("Customer")
      .select("id")
      .eq("id", decoded.sub)
      .maybeSingle();
    if (!customer) {
      return NextResponse.json({ message: "Account not found" }, { status: 401 });
    }
    return NextResponse.json(issueCustomerTokens(customer.id));
  } catch {
    return NextResponse.json({ message: "Refresh failed" }, { status: 401 });
  }
}

