// scripts/push-sqld.mjs
//
// Gera o SQL do schema Prisma e aplica diretamente no sqld local (TURSO_URL).

import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_URL || "http://127.0.0.1:8080";
const sql = execSync(
  "npx prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script",
  { encoding: "utf8" },
);

const client = createClient({ url });
await client.executeMultiple(sql);

const tables = await client.execute(
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name",
);
console.log("Tabelas no sqld:", tables.rows.map((r) => r[0]).join(", "));

for (const file of [
  "replica.db",
  "replica.db-shm",
  "replica.db-wal",
  "replica.db-info",
  "replica.db-client_wal_index",
]) {
  rmSync(file, { force: true });
}
