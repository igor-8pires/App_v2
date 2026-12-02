// src/lib/mobile-session.ts
//
// Sessão do app Capacitor: JWT HS256 assinado com MOBILE_SESSION_SECRET
// (ou AUTH_SECRET). O app guarda o token e o envia como
// `Authorization: Bearer <token>` — sem cookies, porque a WebView do
// Capacitor roda em outra origem (capacitor://localhost / https://localhost).

import { createHmac, timingSafeEqual } from "node:crypto";

export type MobileRole = "ADMIN" | "VENDEDOR" | "ENTREGADOR";

export type MobileSessionClaims = {
  sub: string;
  name: string;
  email: string;
  role: MobileRole;
  iat: number;
  exp: number;
  typ: "mobile-session";
};

export const MOBILE_SESSION_TTL_SECONDS = 8 * 60 * 60;

function getSecret() {
  const secret = process.env.MOBILE_SESSION_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("MOBILE_SESSION_SECRET/AUTH_SECRET não configurado.");
  return secret;
}

function base64url(input: Buffer | string) {
  return Buffer.from(input).toString("base64url");
}

function sign(data: string, secret: string) {
  return createHmac("sha256", secret).update(data).digest("base64url");
}

export function signMobileSession(
  user: { id: string; name: string; email: string; role: MobileRole },
  { ttlSeconds = MOBILE_SESSION_TTL_SECONDS, now = Date.now() } = {},
) {
  const iat = Math.floor(now / 1000);
  const claims: MobileSessionClaims = {
    sub: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    iat,
    exp: iat + ttlSeconds,
    typ: "mobile-session",
  };
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify(claims));
  const signature = sign(`${header}.${payload}`, getSecret());
  return { token: `${header}.${payload}.${signature}`, claims };
}

export function verifyMobileSession(
  token: string | null | undefined,
  { now = Date.now() } = {},
): MobileSessionClaims | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;

  const expected = Buffer.from(sign(`${header}.${payload}`, getSecret()));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

  try {
    const headerJson = JSON.parse(Buffer.from(header, "base64url").toString("utf8"));
    if (headerJson.alg !== "HS256") return null;
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as MobileSessionClaims;
    if (claims.typ !== "mobile-session" || !claims.sub || !claims.role) return null;
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= now) return null;
    return claims;
  } catch {
    return null;
  }
}

export function readBearerToken(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}
