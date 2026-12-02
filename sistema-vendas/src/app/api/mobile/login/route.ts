// src/app/api/mobile/login/route.ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeCredentials } from "@/lib/auth-credentials";
import { mobileCorsHeaders, mobileOptionsResponse } from "@/lib/mobile-cors";
import { signMobileSession, type MobileRole } from "@/lib/mobile-session";

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export function OPTIONS(request: Request) {
  return mobileOptionsResponse(request);
}

export async function POST(request: Request) {
  const headers = mobileCorsHeaders(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400, headers });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Informe email e senha válidos." }, { status: 400, headers });
  }

  const user = await authorizeCredentials(parsed.data.email, parsed.data.password);
  if (!user) {
    return NextResponse.json({ error: "Credenciais inválidas." }, { status: 401, headers });
  }

  const { token, claims } = signMobileSession({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role as MobileRole,
  });

  return NextResponse.json(
    {
      token,
      expiresAt: new Date(claims.exp * 1000).toISOString(),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
    { status: 200, headers },
  );
}
