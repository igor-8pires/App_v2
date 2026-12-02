// src/mobile/token-client.ts
//
// Autenticação do app Capacitor contra a API Next.js (/api/mobile/login e
// /api/mobile/turso-token) e renovação automática do token temporário do Turso.

import type { MobileRole } from "@/lib/mobile-session";
import type { MobileTursoCredentials } from "@/lib/turso-platform";

export type MobileUser = {
  id: string;
  name: string;
  email: string;
  role: MobileRole;
};

export type StoredMobileSession = {
  token: string;
  expiresAt: string;
  user: MobileUser;
};

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const SESSION_KEY = "sistema-vendas:mobile:session";
const TURSO_KEY = "sistema-vendas:mobile:turso-credentials";
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

function defaultStorage(): KeyValueStorage | null {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export function getMobileApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_MOBILE_API_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  if (typeof window !== "undefined" && window.location?.origin?.startsWith("http")) {
    return window.location.origin;
  }
  return "";
}

export function loadStoredMobileSession(
  storage: KeyValueStorage | null = defaultStorage(),
): StoredMobileSession | null {
  if (!storage) return null;
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredMobileSession;
  } catch {
    return null;
  }
}

export function saveStoredMobileSession(
  session: StoredMobileSession,
  storage: KeyValueStorage | null = defaultStorage(),
) {
  storage?.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearMobileAuthStorage(storage: KeyValueStorage | null = defaultStorage()) {
  storage?.removeItem(SESSION_KEY);
  storage?.removeItem(TURSO_KEY);
}

export function loadStoredTursoCredentials(
  storage: KeyValueStorage | null = defaultStorage(),
): MobileTursoCredentials | null {
  if (!storage) return null;
  const raw = storage.getItem(TURSO_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as MobileTursoCredentials;
  } catch {
    return null;
  }
}

export function saveStoredTursoCredentials(
  credentials: MobileTursoCredentials,
  storage: KeyValueStorage | null = defaultStorage(),
) {
  storage?.setItem(TURSO_KEY, JSON.stringify(credentials));
}

export function isExpiringSoon(expiresAtIso: string, now = Date.now(), bufferMs = REFRESH_BUFFER_MS) {
  const exp = Date.parse(expiresAtIso);
  if (!Number.isFinite(exp)) return true;
  return exp - now <= bufferMs;
}

export async function loginMobile(
  { email, password }: { email: string; password: string },
  {
    apiBaseUrl = getMobileApiBaseUrl(),
    fetchImpl = fetch,
    storage = defaultStorage(),
  }: { apiBaseUrl?: string; fetchImpl?: typeof fetch; storage?: KeyValueStorage | null } = {},
): Promise<StoredMobileSession> {
  const response = await fetchImpl(`${apiBaseUrl}/api/mobile/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = (await response.json()) as StoredMobileSession & { error?: string };
  if (!response.ok || !data.token || !data.user) {
    throw new Error(data.error || "Falha ao autenticar no servidor.");
  }

  saveStoredMobileSession(data, storage);
  return data;
}

export async function fetchTursoCredentials(
  sessionToken: string,
  {
    apiBaseUrl = getMobileApiBaseUrl(),
    fetchImpl = fetch,
    storage = defaultStorage(),
  }: { apiBaseUrl?: string; fetchImpl?: typeof fetch; storage?: KeyValueStorage | null } = {},
): Promise<MobileTursoCredentials> {
  const response = await fetchImpl(`${apiBaseUrl}/api/mobile/turso-token`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${sessionToken}`,
      "Content-Type": "application/json",
    },
  });

  const data = (await response.json()) as MobileTursoCredentials & { error?: string };
  if (!response.ok || !data.tenant?.authToken || !data.tenant?.url) {
    throw new Error(data.error || "Falha ao obter token temporário do Turso.");
  }

  saveStoredTursoCredentials(data, storage);
  return data;
}

/**
 * Retorna credenciais válidas do Turso; se o token estiver ausente ou perto de
 * expirar e houver sessão mobile válida, solicita renovação ao servidor Next.js.
 */
export async function ensureFreshTursoCredentials({
  apiBaseUrl = getMobileApiBaseUrl(),
  fetchImpl = fetch,
  storage = defaultStorage(),
  now = Date.now(),
}: {
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  storage?: KeyValueStorage | null;
  now?: number;
} = {}): Promise<{ credentials: MobileTursoCredentials | null; refreshed: boolean }> {
  const cached = loadStoredTursoCredentials(storage);
  if (cached && !isExpiringSoon(cached.tenant.expiresAt, now)) {
    return { credentials: cached, refreshed: false };
  }

  const session = loadStoredMobileSession(storage);
  if (!session || isExpiringSoon(session.expiresAt, now, 0)) {
    return { credentials: cached, refreshed: false };
  }

  const fresh = await fetchTursoCredentials(session.token, { apiBaseUrl, fetchImpl, storage });
  return { credentials: fresh, refreshed: true };
}
