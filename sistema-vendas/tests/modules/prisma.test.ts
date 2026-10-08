/** @jest-environment node */
import { prisma } from "@/lib/prisma";

describe("cliente Prisma", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("usa um banco SQLite local nos testes", () => {
    expect(process.env.DATABASE_URL).toMatch(/^file:/);
  });

  it("conecta ao test.db e executa uma query", async () => {
    const rows = await prisma.$queryRaw<{ ok: number | bigint }[]>`select 1 as ok`;

    expect(Number(rows[0].ok)).toBe(1);
  });
});