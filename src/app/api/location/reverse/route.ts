import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

interface ParsedAddress {
  line1: string;
  city: string;
  state: string;
  pincode: string;
  provider: "google" | "osm";
}

function parseGoogleAddress(result: {
  formatted_address?: string;
  address_components?: Array<{ long_name: string; types: string[] }>;
}): ParsedAddress {
  const comps = result.address_components ?? [];
  const find = (type: string) =>
    comps.find((c) => c.types.includes(type))?.long_name ?? "";

  const streetParts = [
    find("premise"),
    find("street_number"),
    find("route"),
    find("sublocality_level_2"),
    find("sublocality_level_1"),
  ].filter(Boolean);

  const line1 =
    streetParts.length > 0
      ? streetParts.join(", ")
      : String(result.formatted_address ?? "")
          .split(",")
          .slice(0, 3)
          .join(",")
          .trim();

  return {
    line1,
    city:
      find("locality") ||
      find("administrative_area_level_3") ||
      find("administrative_area_level_2"),
    state: find("administrative_area_level_1"),
    pincode: find("postal_code").replace(/\D/g, "").slice(0, 6),
    provider: "google",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { lat?: number; lon?: number };
    const lat = Number(body.lat);
    const lon = Number(body.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return NextResponse.json(
        { message: "Valid latitude and longitude required" },
        { status: 400 }
      );
    }

    const sb = getSupabaseAdmin();
    const { data } = await sb
      .from("ShopSettings")
      .select("locationApiKeys")
      .eq("id", "default")
      .maybeSingle();

    const keys = Array.isArray(data?.locationApiKeys)
      ? (data!.locationApiKeys as string[])
          .map((k) => String(k).trim())
          .filter(Boolean)
      : [];

    for (const key of keys) {
      try {
        const res = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lon}&key=${encodeURIComponent(
            key
          )}`,
          { signal: AbortSignal.timeout(5000) }
        );
        if (!res.ok) continue;
        const json = (await res.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            address_components?: Array<{ long_name: string; types: string[] }>;
          }>;
        };
        if (json.status === "OK" && json.results && json.results.length > 0) {
          return NextResponse.json(parseGoogleAddress(json.results[0]));
        }
        // On OVER_QUERY_LIMIT / REQUEST_DENIED / quota hit, try the next key automatically
      } catch {
        // Try next key
      }
    }

    // Automatic fallback to free OpenStreetMap Nominatim
    const osmRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`,
      {
        headers: { "User-Agent": "AMiN-Perfumes-Store/1.0" },
        signal: AbortSignal.timeout(6000),
      }
    );
    const osm = (await osmRes.json()) as {
      display_name?: string;
      address?: Record<string, string | undefined>;
    };
    const a = osm.address ?? {};
    const streetParts = [
      a.house_number,
      a.building,
      a.road,
      a.neighbourhood,
      a.suburb,
    ].filter(Boolean);

    return NextResponse.json({
      line1:
        streetParts.length > 0
          ? streetParts.join(", ")
          : String(osm.display_name ?? "")
              .split(",")
              .slice(0, 3)
              .join(",")
              .trim(),
      city: a.city || a.town || a.village || a.state_district || "",
      state: a.state || "",
      pincode: String(a.postcode ?? "")
        .replace(/\D/g, "")
        .slice(0, 6),
      provider: "osm",
    } satisfies ParsedAddress);
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "Could not detect address",
      },
      { status: 500 }
    );
  }
}
