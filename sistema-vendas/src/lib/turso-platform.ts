// src/lib/turso-platform.ts
//
// Emissão de tokens temporários do Turso para o app Capacitor.
// Modelo multi-tenant: cada vendedor tem o próprio banco Turso
// (`${TURSO_TENANT_DB_PREFIX}-${userId}`), replicado no aparelho como
// `local.db`. Opcionalmente, um banco de catálogo compartilhado é entregue
// com token SOMENTE LEITURA.
//
// O token da Platform API (TURSO_PLATFORM_API_TOKEN) NUNCA sai do servidor.

const TURSO_API_BASE = "https://api.turso.tech/v1";

export type TursoAuthorization = "full-access" | "read-only";

export type TursoDatabaseCredentials = {
  dbName: string;
  url: string;
  authToken: string;
  authorization: TursoAuthorization;
  expiresAt: string;
};

export type MobileTursoCredentials = {
  tenant: TursoDatabaseCredentials;
  catalog: TursoDatabaseCredentials | null;
};

export class TursoPlatformError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

type TursoConfig = {
  apiToken: string;
  org: string;
  group: string;
  tenantPrefix: string;
  tenantSeedDb: string | null;
  catalogDb: string | null;
  expiration: string;
};

export function getTursoConfig(env: NodeJS.ProcessEnv = process.env): TursoConfig {
  const apiToken = env.TURSO_PLATFORM_API_TOKEN;
  const org = env.TURSO_ORG;
  if (!apiToken || !org) {
    throw new TursoPlatformError("TURSO_PLATFORM_API_TOKEN/TURSO_ORG não configurados.");
  }
  return {
    apiToken,
    org,
    group: env.TURSO_GROUP || "default",
    tenantPrefix: env.TURSO_TENANT_DB_PREFIX || "vendas-seller",
    tenantSeedDb: env.TURSO_TENANT_SEED_DB || null,
    catalogDb: env.TURSO_CATALOG_DB || null,
    expiration: env.TURSO_TOKEN_EXPIRATION || "1h",
  };
}

/** Nome de banco válido no Turso: minúsculas, números e hífen (máx. 64). */
export function tenantDatabaseName(prefix: string, userId: string) {
  const slug = `${prefix}-${userId}`
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug.slice(0, 64).replace(/-$/, "");
}

/** Converte "1h", "30m", "2w1d" em milissegundos. */
export function parseExpirationMs(expiration: string) {
  const units: Record<string, number> = {
    s: 1_000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000,
  };
  const matches = [...expiration.matchAll(/(\d+)([smhdw])/g)];
  if (matches.length === 0 || matches.map((m) => m[0]).join("") !== expiration) {
    throw new TursoPlatformError(`Expiração inválida: ${expiration}`);
  }
  return matches.reduce((total, [, value, unit]) => total + Number(value) * units[unit], 0);
}

function expiresAtFromJwt(jwt: string, fallbackMs: number) {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString("utf8"));
    if (typeof payload.exp === "number") return new Date(payload.exp * 1000).toISOString();
  } catch {
    // ignora: usa o fallback
  }
  return new Date(Date.now() + fallbackMs).toISOString();
}

export function createTursoPlatformClient(
  config: TursoConfig,
  fetchImpl: typeof fetch = fetch,
) {
  async function request<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T | null }> {
    const response = await fetchImpl(`${TURSO_API_BASE}/organizations/${config.org}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.apiToken}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const text = await response.text();
    const body = text ? (JSON.parse(text) as T) : null;
    return { status: response.status, body };
  }

  async function getDatabaseHostname(dbName: string): Promise<string | null> {
    const { status, body } = await request<{ database?: { Hostname?: string } }>(
      `/databases/${encodeURIComponent(dbName)}`,
    );
    if (status === 404) return null;
    if (status >= 400 || !body?.database?.Hostname) {
      throw new TursoPlatformError(`Falha ao consultar banco ${dbName}.`, status);
    }
    return body.database.Hostname;
  }

  async function createDatabase(dbName: string): Promise<string> {
    const { status, body } = await request<{ database?: { Hostname?: string } }>(`/databases`, {
      method: "POST",
      body: JSON.stringify({
        name: dbName,
        group: config.group,
        ...(config.tenantSeedDb ? { seed: { type: "database", name: config.tenantSeedDb } } : {}),
      }),
    });
    if (status === 409) {
      const hostname = await getDatabaseHostname(dbName);
      if (hostname) return hostname;
    }
    if (status >= 400 || !body?.database?.Hostname) {
      throw new TursoPlatformError(`Falha ao criar banco ${dbName}.`, status);
    }
    return body.database.Hostname;
  }

  async function createToken(dbName: string, authorization: TursoAuthorization) {
    const query = new URLSearchParams({ expiration: config.expiration, authorization });
    const { status, body } = await request<{ jwt?: string }>(
      `/databases/${encodeURIComponent(dbName)}/auth/tokens?${query.toString()}`,
      { method: "POST" },
    );
    if (status >= 400 || !body?.jwt) {
      throw new TursoPlatformError(`Falha ao emitir token para ${dbName}.`, status);
    }
    return body.jwt;
  }

  async function credentialsFor(
    dbName: string,
    authorization: TursoAuthorization,
    { provision = false } = {},
  ): Promise<TursoDatabaseCredentials> {
    let hostname = await getDatabaseHostname(dbName);
    if (!hostname) {
      if (!provision) throw new TursoPlatformError(`Banco ${dbName} não encontrado.`, 404);
      hostname = await createDatabase(dbName);
    }
    const authToken = await createToken(dbName, authorization);
    return {
      dbName,
      url: `libsql://${hostname}`,
      authToken,
      authorization,
      expiresAt: expiresAtFromJwt(authToken, parseExpirationMs(config.expiration)),
    };
  }

  return { getDatabaseHostname, createDatabase, createToken, credentialsFor };
}

/**
 * Credenciais do app para um usuário autenticado:
 * - `tenant`: banco do vendedor, full-access, criado sob demanda
 *   (a partir de TURSO_TENANT_SEED_DB, se configurado).
 * - `catalog`: banco compartilhado, read-only (se TURSO_CATALOG_DB existir).
 */
export async function issueMobileTursoCredentials(
  userId: string,
  { env = process.env, fetchImpl = fetch }: { env?: NodeJS.ProcessEnv; fetchImpl?: typeof fetch } = {},
): Promise<MobileTursoCredentials> {
  const config = getTursoConfig(env);
  const client = createTursoPlatformClient(config, fetchImpl);
  const tenantDb = tenantDatabaseName(config.tenantPrefix, userId);

  const [tenant, catalog] = await Promise.all([
    client.credentialsFor(tenantDb, "full-access", { provision: true }),
    config.catalogDb ? client.credentialsFor(config.catalogDb, "read-only") : Promise.resolve(null),
  ]);

  return { tenant, catalog };
}
