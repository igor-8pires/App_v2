type AuthConfig = {
  session: { strategy: string; maxAge: number };
  pages: { signIn: string };
  providers: Array<{ id: string }>;
  callbacks: {
    jwt: (args: {
      token: Record<string, unknown>;
      user: { id: string; role: string };
    }) => Promise<Record<string, unknown>>;
    session: (args: {
      session: { user?: Record<string, unknown> };
      token: Record<string, unknown>;
    }) => Promise<{ user?: Record<string, unknown> }>;
  };
};

jest.mock("next-auth", () => ({
  __esModule: true,
  default: jest.fn(() => ({
    handlers: { GET: jest.fn(), POST: jest.fn() },
    signIn: jest.fn(),
    signOut: jest.fn(),
    auth: jest.fn(),
  })),
}));

jest.mock("next-auth/providers/credentials", () => ({
  __esModule: true,
  default: jest.fn((config: Record<string, unknown>) => ({
    id: "credentials",
    ...config,
  })),
}));

jest.mock("@/lib/auth-credentials", () => ({
  authorizeCredentials: jest.fn(),
}));

import NextAuth from "next-auth";
import "@/lib/auth";
import { usersByRole } from "../fixtures/users";

const mockAuthConfig = (
  NextAuth as unknown as { mock: { calls: Array<[AuthConfig]> } }
).mock.calls[0][0];

describe("configuração do auth", () => {
  it("configura login por credenciais e sessão JWT", () => {
    expect(mockAuthConfig.session).toEqual({
      strategy: "jwt",
      maxAge: 8 * 60 * 60,
    });
    expect(mockAuthConfig.pages).toEqual({ signIn: "/login" });
    expect(mockAuthConfig.providers).toHaveLength(1);
    expect(mockAuthConfig.providers[0].id).toBe("credentials");
  });

  it("copia id e role do usuário para o token", async () => {
    const token = await mockAuthConfig.callbacks.jwt({
      token: {},
      user: { id: usersByRole.ADMIN.id, role: usersByRole.ADMIN.role },
    });

    expect(token).toMatchObject({ id: usersByRole.ADMIN.id, role: usersByRole.ADMIN.role });
  });

  it("copia id e role do token para a sessão", async () => {
    const session = await mockAuthConfig.callbacks.session({
      session: { user: {} },
      token: { id: usersByRole.VENDEDOR.id, role: usersByRole.VENDEDOR.role },
    });

    expect(session.user).toMatchObject({
      id: usersByRole.VENDEDOR.id,
      role: usersByRole.VENDEDOR.role,
    });
  });
});
