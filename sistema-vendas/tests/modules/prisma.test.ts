/** @jest-environment node */

jest.mock("@prisma/client", () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({})),
}));

import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const mockedPrismaClient = jest.mocked(PrismaClient);

describe("cliente Prisma", () => {
  it("cria e exporta uma instância do PrismaClient", () => {
    expect(prisma).toBeDefined();
    expect(mockedPrismaClient).toHaveBeenCalledTimes(1);
  });

  it("armazena a instância no global fora de produção", () => {
    const globalWithPrisma = globalThis as typeof globalThis & {
      prisma?: unknown;
    };

    expect(globalWithPrisma.prisma).toBe(prisma);
  });
});
