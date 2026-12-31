import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string };
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { error } = await sb
      .from("NewsletterSubscriber")
      .upsert({ email }, { onConflict: "email" });

    if (error) {
      const msg = String(error.message ?? "").toLowerCase();
      if (msg.includes("newslettersubscriber") || msg.includes("relation") || msg.includes("schema cache")) {
        return NextResponse.json({ ok: true, saved: false });
      }
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, saved: true });
  } catch (err) {
    return NextResponse.json(
      { message: err instanceof Error ? err.message : "Subscription failed" },
      { status: 500 }
    );
  }
}

