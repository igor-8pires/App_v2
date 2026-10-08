import { execSync } from "node:child_process";
import path from "node:path";

export default async function globalSetup() {
  const dbUrl = `file:${path.resolve(__dirname, "../test.db")}`;
  process.env.DATABASE_URL = dbUrl;

  execSync(
    `npx prisma db push --force-reset --config prisma7.config.ts --url "${dbUrl}"`,
    { stdio: "inherit", env: { ...process.env, DATABASE_URL: dbUrl } },
  );
}