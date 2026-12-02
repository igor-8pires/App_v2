// src/lib/mobile-cors.ts
//
// Headers CORS para chamadas vindas da WebView do Capacitor
// (capacitor://localhost, ionic://localhost, https://localhost, http://localhost).

const DEFAULT_ALLOWED_ORIGINS = [
  "capacitor://localhost",
  "ionic://localhost",
  "https://localhost",
  "http://localhost",
  "http://localhost:3000",
];

function resolveAllowedOrigin(request?: Request): string {
  const origin = request?.headers.get("origin");
  const configured = process.env.MOBILE_ALLOWED_ORIGINS
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const allowed = configured && configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;

  if (origin && allowed.includes(origin)) {
    return origin;
  }
  return allowed[0];
}

export function mobileCorsHeaders(request?: Request): HeadersInit {
  return {
    "Access-Control-Allow-Origin": resolveAllowedOrigin(request),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

export function mobileOptionsResponse(request: Request) {
  return new Response(null, {
    status: 204,
    headers: mobileCorsHeaders(request),
  });
}
