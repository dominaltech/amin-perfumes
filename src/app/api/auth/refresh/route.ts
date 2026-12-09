import { NextRequest, NextResponse } from "next/server";
import {
  getRefreshSecret,
  issueCustomerTokens,
  verifyJwt,
} from "@/lib/server/auth";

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
    return NextResponse.json(issueCustomerTokens(decoded.sub));
  } catch {
    return NextResponse.json({ message: "Refresh failed" }, { status: 401 });
  }
}

