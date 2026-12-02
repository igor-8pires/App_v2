// src/app/api/mobile/turso-token/route.ts
import { NextResponse } from "next/server";
import { mobileCorsHeaders, mobileOptionsResponse } from "@/lib/mobile-cors";
import { readBearerToken, verifyMobileSession } from "@/lib/mobile-session";
import { issueMobileTursoCredentials, TursoPlatformError } from "@/lib/turso-platform";

export function OPTIONS(request: Request) {
  return mobileOptionsResponse(request);
}

export async function POST(request: Request) {
  const headers = mobileCorsHeaders(request);
  const bearer = readBearerToken(request);
  const session = verifyMobileSession(bearer);

  if (!session) {
    return NextResponse.json(
      { error: "Sessão mobile inválida ou expirada." },
      { status: 401, headers },
    );
  }

  try {
    const credentials = await issueMobileTursoCredentials(session.sub);
    return NextResponse.json(credentials, { status: 200, headers });
  } catch (error) {
    if (error instanceof TursoPlatformError) {
      const status = error.status && error.status >= 400 && error.status < 500 ? error.status : 502;
      return NextResponse.json({ error: error.message }, { status, headers });
    }
    console.error("Erro ao emitir token Turso para mobile:", error);
    return NextResponse.json(
      { error: "Erro interno ao emitir token Turso." },
      { status: 500, headers },
    );
  }
}
