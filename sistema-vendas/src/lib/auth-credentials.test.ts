/** @jest-environment node */

import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authorizeCredentials } from "./auth-credentials";

describe("authorizeCredentials", () => {
  beforeAll(async () => {
    const passwordHash = await hash("123456", 10);

    await prisma.user.upsert({
      where: { email: "admin@teste.com" },
      update: {
        name: "Admin Teste",
        passwordHash,
        role: "ADMIN",
        active: true,
      },
      create: {
        name: "Admin Teste",
        email: "admin@teste.com",
        passwordHash,
        role: "ADMIN",
        active: true,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("deve autenticar usuário válido", async () => {
    const result = await authorizeCredentials("admin@teste.com", "123456");

    expect(result).toMatchObject({
      email: "admin@teste.com",
      role: "ADMIN",
    });
  });

  it("deve rejeitar senha inválida", async () => {
    const result = await authorizeCredentials("admin@teste.com", "senhaerrada");

    expect(result).toBeNull();
  });

  it("deve rejeitar usuário inativo", async () => {
    await prisma.user.update({
      where: { email: "admin@teste.com" },
      data: { active: false },
    });

    const result = await authorizeCredentials("admin@teste.com", "123456");

    expect(result).toBeNull();

    await prisma.user.update({
      where: { email: "admin@teste.com" },
      data: { active: true },
    });
  });

  it("deve rejeitar email vazio", async () => {
    const result = await authorizeCredentials("", "123456");

    expect(result).toBeNull();
  });
});