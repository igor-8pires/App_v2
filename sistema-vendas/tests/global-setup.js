import { execFileSync } from "node:child_process";

export default async function globalSetup() {
  const npm = process.platform === "win32" ? "npx.cmd" : "npx";

  execFileSync(npm, ["prisma", "migrate", "deploy"], {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
  });
};