import { SupabaseClient } from "@supabase/supabase-js";

function formatDobDisplay(dob?: string, dobCode?: string): string | null {
  if (dob) {
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob.trim());
    if (iso) {
      return `${iso[3]}/${iso[2]}/${iso[1]}`;
    }
    const slash = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dob.trim());
    if (slash) {
      return dob.trim();
    }
  }
  if (dobCode && /^\d{6}$/.test(dobCode)) {
    const dd = dobCode.slice(0, 2);
    const mm = dobCode.slice(2, 4);
    const yy = Number(dobCode.slice(4, 6));
    const currentYy = new Date().getFullYear() % 100;
    const yyyy = yy > currentYy ? `19${dobCode.slice(4, 6)}` : `20${dobCode.slice(4, 6)}`;
    return `${dd}/${mm}/${yyyy}`;
  }
  return null;
}

export async function recordWebsiteCustomerActivity(
  sb: SupabaseClient,
  params: {
    customerId: string;
    name: string;
    phone: string;
    dobCode: string;
    dob?: string;
    action: "REGISTER" | "LOGIN";
  }
): Promise<void> {
  try {
    const now = new Date().toISOString();
    const formattedDob = formatDobDisplay(params.dob, params.dobCode);
    const cleanName = params.name.trim() || "Customer";

    const { data: existing, error: selErr } = await sb
      .from("WebsiteCustomer")
      .select("id, name, loginCount")
      .eq("phone", params.phone)
      .maybeSingle();

    if (selErr) {
      // Migration 029 may not be applied yet; never block customer auth.
      return;
    }

    if (existing) {
      const keepExistingName =
        cleanName.toLowerCase() === "customer" &&
        existing.name &&
        String(existing.name).trim().toLowerCase() !== "customer";
      await sb
        .from("WebsiteCustomer")
        .update({
          customerId: params.customerId,
          name: keepExistingName ? existing.name : cleanName,
          ...(formattedDob ? { dateOfBirth: formattedDob } : {}),
          dobCode: params.dobCode,
          lastAction: params.action,
          loginCount: Number(existing.loginCount ?? 0) + 1,
          lastLoginAt: now,
          updatedAt: now,
        })
        .eq("id", existing.id);
      return;
    }

    await sb.from("WebsiteCustomer").insert({
      customerId: params.customerId,
      name: cleanName,
      phone: params.phone,
      dateOfBirth: formattedDob,
      dobCode: params.dobCode,
      lastAction: params.action,
      loginCount: 1,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    // Non-fatal audit sync into WebsiteCustomer
  }
}

