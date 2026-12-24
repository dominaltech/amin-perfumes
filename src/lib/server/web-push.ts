import { getSupabaseAdmin } from "./supabase";

const DEFAULT_VAPID_SUBJECT = "mailto:aminperfumesbydominal@gmail.com";
export const DEFAULT_VAPID_PUBLIC_KEY =
  "BMUrwIsQeEROoEHOd6sxDIEYUI7YlAD0NL0Y4xwmK5O2dzwWnv9HDy1GOg9xh0JcQtkzbRz087pTZsJP_eavcYI";
const DEFAULT_VAPID_PRIVATE_KEY =
  "_RCQ9AyxdgTPGY3-6etFSh07APldYhaNwT2l7_FxYJ8";

function getVapidConfig() {
  return {
    subject:
      process.env.VAPID_SUBJECT?.replace(/[<>]/g, "").trim() ||
      DEFAULT_VAPID_SUBJECT,
    publicKey:
      process.env.VAPID_PUBLIC_KEY ||
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
      DEFAULT_VAPID_PUBLIC_KEY,
    privateKey: process.env.VAPID_PRIVATE_KEY || DEFAULT_VAPID_PRIVATE_KEY,
  };
}

function b64UrlToBytes(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  return Uint8Array.from(Buffer.from(b64, "base64"));
}

function bytesToB64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function hmacSha256(
  keyBytes: Uint8Array,
  data: Uint8Array
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer.slice(
      keyBytes.byteOffset,
      keyBytes.byteOffset + keyBytes.byteLength
    ) as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
  );
  return new Uint8Array(sig);
}

async function buildVapidJwt(
  audience: string,
  subject: string,
  pubKeyB64: string,
  privKeyB64: string
): Promise<string> {
  const pub = b64UrlToBytes(pubKeyB64);
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x: bytesToB64Url(pub.slice(1, 33)),
    y: bytesToB64Url(pub.slice(33, 65)),
    d: privKeyB64,
    ext: true,
  };
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const enc = new TextEncoder();
  const header = bytesToB64Url(
    enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))
  );
  const payload = bytesToB64Url(
    enc.encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1000) + 12 * 3600,
        sub: subject,
      })
    )
  );
  const input = enc.encode(`${header}.${payload}`);
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    input
  );
  return `${header}.${payload}.${bytesToB64Url(new Uint8Array(sig))}`;
}

async function encryptWebPushPayload(
  uaPubB64: string,
  authB64: string,
  payloadJson: string
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const uaPub = b64UrlToBytes(uaPubB64);
  const authSecret = b64UrlToBytes(authB64);

  const serverKeys = (await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  )) as CryptoKeyPair;
  const asPub = new Uint8Array(
    await crypto.subtle.exportKey("raw", serverKeys.publicKey)
  );
  const uaKey = await crypto.subtle.importKey(
    "raw",
    uaPub.buffer.slice(
      uaPub.byteOffset,
      uaPub.byteOffset + uaPub.byteLength
    ) as ArrayBuffer,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: uaKey },
      serverKeys.privateKey,
      256
    )
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prkKey = await hmacSha256(authSecret, shared);
  const keyInfo = concatBytes(enc.encode("WebPush: info\x00"), uaPub, asPub);
  const ikm = await hmacSha256(prkKey, concatBytes(keyInfo, new Uint8Array([1])));

  const prk = await hmacSha256(salt, ikm);
  const cek = (
    await hmacSha256(
      prk,
      concatBytes(enc.encode("Content-Encoding: aes128gcm\x00"), new Uint8Array([1]))
    )
  ).slice(0, 16);
  const nonce = (
    await hmacSha256(
      prk,
      concatBytes(enc.encode("Content-Encoding: nonce\x00"), new Uint8Array([1]))
    )
  ).slice(0, 12);

  const cekKey = await crypto.subtle.importKey(
    "raw",
    cek,
    "AES-GCM",
    false,
    ["encrypt"]
  );
  const plaintext = concatBytes(enc.encode(payloadJson), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce },
      cekKey,
      plaintext.buffer.slice(
        plaintext.byteOffset,
        plaintext.byteOffset + plaintext.byteLength
      ) as ArrayBuffer
    )
  );

  const header = concatBytes(
    salt,
    new Uint8Array([0x00, 0x00, 0x10, 0x00, asPub.length]),
    asPub
  );
  return concatBytes(header, ciphertext);
}

export async function notifyAdminPaymentEvent(params: {
  type:
    | "PAYMENT_STARTED"
    | "PAYMENT_INCOMPLETE"
    | "PAYMENT_FAILED"
    | "PAYMENT_PAID"
    | "SHIPPING_ALERT";
  title: string;
  body: string;
  url?: string;
  cashfreeOrderId?: string;
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  amountPaise?: number;
}) {
  try {
    const sb = getSupabaseAdmin();
    await sb.from("AdminNotification").insert({
      type: params.type,
      title: params.title,
      body: params.body,
      url: params.url || "/orders",
      cashfreeOrderId: params.cashfreeOrderId || null,
      orderId: params.orderId || null,
      customerName: params.customerName || null,
      customerPhone: params.customerPhone || null,
      amountPaise: params.amountPaise ?? null,
    });

    const { data: subs } = await sb
      .from("AdminPushSubscription")
      .select("id, endpoint, p256dh, auth");

    if (!subs || subs.length === 0) return { sent: 0, total: 0 };

    const { publicKey, privateKey, subject } = getVapidConfig();
    const payloadJson = JSON.stringify({
      title: params.title,
      body: params.body,
      url: params.url || "/orders",
      type: params.type,
      tag: `${params.type.toLowerCase()}_${params.cashfreeOrderId || Date.now()}`,
    });

    let sent = 0;
    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          const origin = new URL(sub.endpoint).origin;
          const jwt = await buildVapidJwt(origin, subject, publicKey, privateKey);
          const bodyBytes = await encryptWebPushPayload(
            sub.p256dh,
            sub.auth,
            payloadJson
          );
          const res = await fetch(sub.endpoint, {
            method: "POST",
            headers: {
              Authorization: `vapid t=${jwt}, k=${publicKey}`,
              "Content-Encoding": "aes128gcm",
              "Content-Type": "application/octet-stream",
              TTL: "86400",
              Urgency: "high",
            },
            body: bodyBytes.buffer.slice(
              bodyBytes.byteOffset,
              bodyBytes.byteOffset + bodyBytes.byteLength
            ) as ArrayBuffer,
          });
          if (res.status === 404 || res.status === 410) {
            await sb.from("AdminPushSubscription").delete().eq("id", sub.id);
          } else if (res.ok) {
            sent += 1;
          }
        } catch {
          // Non-fatal push delivery failure per endpoint
        }
      })
    );

    return { sent, total: subs.length };
  } catch {
    return { sent: 0, total: 0 };
  }
}

