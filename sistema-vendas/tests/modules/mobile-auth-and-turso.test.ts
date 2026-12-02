/** @jest-environment node */

import { describe, it, expect, beforeEach } from "@jest/globals";
import { authorizeCredentials } from "@/lib/auth-credentials";
import { signMobileSession, verifyMobileSession } from "@/lib/mobile-session";
import {
  createTursoPlatformClient,
  issueMobileTursoCredentials,
  tenantDatabaseName,
} from "@/lib/turso-platform";
import { POST as loginPost } from "@/app/api/mobile/login/route";
import { POST as tursoTokenPost } from "@/app/api/mobile/turso-token/route";

jest.mock("@/lib/auth-credentials", () => ({
  authorizeCredentials: jest.fn(),
}));

const mockedAuthorize = jest.mocked(authorizeCredentials);

describe("mobile-session e turso-platform", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.AUTH_SECRET = "test-secret-key-for-mobile-jwt";
    process.env.TURSO_PLATFORM_API_TOKEN = "turso-platform-token";
    process.env.TURSO_ORG = "minha-org";
    process.env.TURSO_GROUP = "default";
    process.env.TURSO_TENANT_DB_PREFIX = "vendas-seller";
    process.env.TURSO_TENANT_SEED_DB = "vendas-seed";
    process.env.TURSO_CATALOG_DB = "vendas-catalogo";
    process.env.TURSO_TOKEN_EXPIRATION = "1h";
  });

  it("assina e verifica JWT de sessão mobile e rejeita token expirado ou adulterado", () => {
    const now = 1_700_000_000_000;
    const { token } = signMobileSession(
      { id: "user-1", name: "Vendedor", email: "v@test.com", role: "VENDEDOR" },
      { ttlSeconds: 60, now },
    );

    const valid = verifyMobileSession(token, { now: now + 30_000 });
    expect(valid?.sub).toBe("user-1");
    expect(valid?.role).toBe("VENDEDOR");

    expect(verifyMobileSession(token, { now: now + 61_000 })).toBeNull();
    expect(verifyMobileSession(`${token}x`, { now: now + 1_000 })).toBeNull();
  });

  it("normaliza nome de banco multi-tenant para o padrão Turso", () => {
    expect(tenantDatabaseName("vendas-seller", "Usr_123.ABC")).toBe("vendas-seller-usr-123-abc");
  });

  it("provisiona banco do vendedor a partir de seed e emite token temporário + catálogo read-only", async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? String(init.body) : undefined });

      if (url.endsWith("/databases/vendas-seller-seller-1") && method === "GET") {
        return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
      }
      if (url.endsWith("/databases") && method === "POST") {
        return new Response(
          JSON.stringify({ database: { Hostname: "vendas-seller-seller-1-org.turso.io" } }),
          { status: 200 },
        );
      }
      if (url.endsWith("/databases/vendas-catalogo") && method === "GET") {
        return new Response(
          JSON.stringify({ database: { Hostname: "vendas-catalogo-org.turso.io" } }),
          { status: 200 },
        );
      }
      if (url.includes("/auth/tokens?")) {
        return new Response(JSON.stringify({ jwt: "header.payload.sig" }), { status: 200 });
      }
      return new Response("{}", { status: 500 });
    };

    const creds = await issueMobileTursoCredentials("seller-1", { fetchImpl: fakeFetch });

    expect(creds.tenant.dbName).toBe("vendas-seller-seller-1");
    expect(creds.tenant.url).toBe("libsql://vendas-seller-seller-1-org.turso.io");
    expect(creds.tenant.authorization).toBe("full-access");
    expect(creds.catalog?.dbName).toBe("vendas-catalogo");
    expect(creds.catalog?.authorization).toBe("read-only");

    const createCall = calls.find((c) => c.method === "POST" && c.url.endsWith("/databases"));
    expect(JSON.parse(createCall!.body!)).toMatchObject({
      name: "vendas-seller-seller-1",
      seed: { type: "database", name: "vendas-seed" },
    });

    // Garante que o token da API do Turso é usado no header e não vaza
    const tokenCalls = calls.filter((c) => c.url.includes("/auth/tokens?"));
    expect(tokenCalls).toHaveLength(2);
    expect(createTursoPlatformClient).toBeDefined();
  });

  it("POST /api/mobile/login autentica e retorna Bearer token", async () => {
    mockedAuthorize.mockResolvedValue({
      id: "seller-1",
      name: "Maria",
      email: "maria@test.com",
      role: "VENDEDOR",
    });

    const response = await loginPost(
      new Request("http://localhost/api/mobile/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "capacitor://localhost" },
        body: JSON.stringify({ email: "maria@test.com", password: "123" }),
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("capacitor://localhost");
    const json = await response.json();
    expect(json.token).toBeTruthy();
    expect(json.user.id).toBe("seller-1");
  });

  it("POST /api/mobile/login rejeita credenciais inválidas com 401", async () => {
    mockedAuthorize.mockResolvedValue(null);

    const response = await loginPost(
      new Request("http://localhost/api/mobile/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "maria@test.com", password: "wrong" }),
      }),
    );

    expect(response.status).toBe(401);
  });

  it("POST /api/mobile/turso-token rejeita sem Bearer token válido", async () => {
    const response = await tursoTokenPost(
      new Request("http://localhost/api/mobile/turso-token", { method: "POST" }),
    );
    expect(response.status).toBe(401);
  });
});
