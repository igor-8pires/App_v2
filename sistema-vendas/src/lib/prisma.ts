// src/lib/prisma.ts
import { PrismaClient } from "../generated/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

const tursoUrl = process.env.NODE_ENV === "test" ? undefined : process.env.TURSO_URL;
const localReplicaUrl = process.env.TURSO_LOCAL_URL ?? "file:./replica.db";

const adapter = new PrismaLibSQL(
  tursoUrl
    ? {
        url: localReplicaUrl,
        syncUrl: tursoUrl,
        authToken: process.env.AUTH_TOKEN,
        syncInterval: Number(process.env.TURSO_SYNC_INTERVAL ?? 60),
      }
    : {
        url: process.env.DATABASE_URL ?? "file:./dev.db",
      },
);

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
