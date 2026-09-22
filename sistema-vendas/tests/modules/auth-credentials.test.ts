/** @jest-environment node */

import { describe, it, expect, beforeAll, afterAll } from "@jest/globals";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authorizeCredentials } from "../../src/lib/auth-credentials";
import { inactiveUser, usersByRole } from "../fixtures/users";

const adminUser = usersByRole.ADMIN;

describe("authorizeCredentials", () => {
  beforeAll(async () => {
    const passwordHash = await hash(adminUser.password, 10);

    await prisma.user.upsert({
      where: { email: adminUser.email },
      update: {
        name: adminUser.name,
        passwordHash,
        role: adminUser.role,
        active: adminUser.active,
      },
      create: {
        name: adminUser.name,
        email: adminUser.email,
        passwordHash,
        role: adminUser.role,
        active: adminUser.active,
      },
    });

    await prisma.user.upsert({
      where: { email: inactiveUser.email },
      update: {
        name: inactiveUser.name,
        passwordHash: await hash(inactiveUser.password, 10),
        role: inactiveUser.role,
        active: inactiveUser.active,
      },
      create: {
        name: inactiveUser.name,
        email: inactiveUser.email,
        passwordHash: await hash(inactiveUser.password, 10),
        role: inactiveUser.role,
        active: inactiveUser.active,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("deve autenticar usuário válido", async () => {
    const result = await authorizeCredentials(adminUser.email, adminUser.password);

    expect(result).toMatchObject({
      email: adminUser.email,
      role: adminUser.role,
    });
  });

  it("deve rejeitar senha inválida", async () => {
    const result = await authorizeCredentials(adminUser.email, "senhaerrada");

    expect(result).toBeNull();
  });

  it("deve rejeitar usuário inativo", async () => {
    await prisma.user.update({
      where: { email: adminUser.email },
      data: { active: inactiveUser.active },
    });

    const result = await authorizeCredentials(adminUser.email, adminUser.password);

    expect(result).toBeNull();

    await prisma.user.update({
      where: { email: adminUser.email },
      data: { active: adminUser.active },
    });
  });

  it("deve rejeitar email vazio", async () => {
    const result = await authorizeCredentials("", "123456");

    expect(result).toBeNull();
  });
});