import { NextResponse } from "next/server";
import { getPublicSettings } from "@/lib/server/domain";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const settings = await getPublicSettings();
    return NextResponse.json(settings, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 }
    );
  }
}

