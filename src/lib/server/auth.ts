import crypto from "crypto";
import { NextRequest } from "next/server";

export interface JwtPayload {
  sub: string;
  role: "CUSTOMER" | "ADMIN" | "MANAGER" | "HELPER";
  type: "customer" | "staff";
  exp: number;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): Buffer {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  return Buffer.from(
    input.replace(/-/g, "+").replace(/_/g, "/") + pad,
    "base64"
  );
}

function signJwt(
  payload: Omit<JwtPayload, "exp">,
  secret: string,
  expiresInSeconds: number
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    })
  );
  const sig = base64UrlEncode(
    crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${sig}`;
}

export function verifyJwt(token: string, secret: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expected = base64UrlEncode(
      crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest()
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(base64UrlDecode(body).toString("utf8")) as JwtPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAccessSecret(): string {
  return process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-in-prod";
}

export function getRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-in-prod";
}

export function issueCustomerTokens(customerId: string) {
  const base = {
    sub: customerId,
    role: "CUSTOMER" as const,
    type: "customer" as const,
  };
  return {
    accessToken: signJwt(base, getAccessSecret(), 60 * 60), // 1h
    refreshToken: signJwt(base, getRefreshSecret(), 60 * 60 * 24 * 30), // 30d
  };
}

export function getAuthCustomerId(req: NextRequest): string | null {
  const header = req.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  const payload = verifyJwt(token, getAccessSecret());
  if (!payload || payload.role !== "CUSTOMER") return null;
  return payload.sub;
}

