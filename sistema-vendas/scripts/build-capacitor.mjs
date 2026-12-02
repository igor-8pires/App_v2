// scripts/build-capacitor.mjs
//
// Gera o bundle estático (`out/`) do app Capacitor sem incluir as rotas de
// servidor (`/api/*`, Server Actions, páginas `[id]` com Prisma).

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const workDir = path.join(root, ".capacitor-web");
const outDir = path.join(root, "out");

rmSync(workDir, { recursive: true, force: true });
mkdirSync(path.join(workDir, "src", "app", "mobile", "pedidos", "novo"), { recursive: true });

// Copia código client/shared necessário (sem api/, sem server actions com prisma, sem [id])
cpSync(path.join(root, "src", "mobile"), path.join(workDir, "src", "mobile"), { recursive: true });
cpSync(path.join(root, "src", "components"), path.join(workDir, "src", "components"), {
  recursive: true,
});
rmSync(path.join(workDir, "src", "components", "offline-snapshot-sync.tsx"), { force: true });
cpSync(path.join(root, "src", "lib", "pricing-core.ts"), path.join(workDir, "src", "lib", "pricing-core.ts"));
cpSync(path.join(root, "src", "lib", "stock-unit.ts"), path.join(workDir, "src", "lib", "stock-unit.ts"));
cpSync(path.join(root, "src", "lib", "delivery-date.ts"), path.join(workDir, "src", "lib", "delivery-date.ts"));
cpSync(path.join(root, "src", "lib", "client-auth.ts"), path.join(workDir, "src", "lib", "client-auth.ts"));
cpSync(path.join(root, "src", "lib", "utils.ts"), path.join(workDir, "src", "lib", "utils.ts"));
cpSync(path.join(root, "src", "lib", "mobile-session.ts"), path.join(workDir, "src", "lib", "mobile-session.ts"));
cpSync(path.join(root, "src", "lib", "turso-platform.ts"), path.join(workDir, "src", "lib", "turso-platform.ts"));

// Copia offline-sync-manager/local-storage-db (usado no fallback tipado do gateway) e NewOrderForm
mkdirSync(path.join(workDir, "src", "modules"), { recursive: true });
cpSync(
  path.join(root, "src", "modules", "local-storage-db.ts"),
  path.join(workDir, "src", "modules", "local-storage-db.ts"),
);
cpSync(
  path.join(root, "src", "modules", "offline-sync-manager.ts"),
  path.join(workDir, "src", "modules", "offline-sync-manager.ts"),
);
mkdirSync(path.join(workDir, "src", "app", "pedidos", "novo"), { recursive: true });
cpSync(
  path.join(root, "src", "app", "pedidos", "novo", "new-order-form.tsx"),
  path.join(workDir, "src", "app", "pedidos", "novo", "new-order-form.tsx"),
);

// Stub client-safe para actions.ts (no Capacitor, isCapacitorNativeRuntime() é true e usa local.db)
writeFileSync(
  path.join(workDir, "src", "app", "pedidos", "novo", "actions.ts"),
  `import type { PricedOrderItem } from "@/lib/pricing-core";

export async function calculateItemPriceAction(
  _input: unknown,
): Promise<{ data?: PricedOrderItem; error?: string }> {
  void _input;
  return { error: "Disponível apenas no modo servidor." };
}
export async function calculateOrderItemsPriceAction(
  _input: unknown,
): Promise<{ data?: PricedOrderItem[]; error?: string }> {
  void _input;
  return { error: "Disponível apenas no modo servidor." };
}
export async function createOrderAction(
  _input: unknown,
): Promise<{ success?: true; orderId?: string; error?: string }> {
  void _input;
  return { error: "Disponível apenas no modo servidor." };
}
`,
);

// Estilos, layout e todas as páginas mobile
cpSync(path.join(root, "src", "app", "globals.css"), path.join(workDir, "src", "app", "globals.css"));
cpSync(path.join(root, "src", "app", "mobile"), path.join(workDir, "src", "app", "mobile"), {
  recursive: true,
});
if (existsSync(path.join(root, "public"))) {
  cpSync(path.join(root, "public"), path.join(workDir, "public"), { recursive: true });
}

writeFileSync(
  path.join(workDir, "src", "app", "layout.tsx"),
  `import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sistema Vendas",
  description: "App offline com SQLite local e Turso",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
`,
);

writeFileSync(
  path.join(workDir, "src", "app", "page.tsx"),
  `export { default } from "./mobile/page";
`,
);

writeFileSync(
  path.join(workDir, "next.config.mjs"),
  `/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
`,
);

cpSync(path.join(root, "tsconfig.json"), path.join(workDir, "tsconfig.json"));
if (existsSync(path.join(root, "postcss.config.mjs"))) {
  cpSync(path.join(root, "postcss.config.mjs"), path.join(workDir, "postcss.config.mjs"));
}

writeFileSync(
  path.join(workDir, "package.json"),
  JSON.stringify({ name: "sistema-vendas-capacitor", private: true }, null, 2),
);

execSync("npx next build --webpack", { stdio: "inherit", cwd: workDir });

rmSync(outDir, { recursive: true, force: true });
cpSync(path.join(workDir, "out"), outDir, { recursive: true });
rmSync(workDir, { recursive: true, force: true });

const nodeMajor = Number(process.versions.node.split(".")[0]);
const localNode22 = "/home/usuario/.local/node22/bin/node";
const capSyncCommand =
  nodeMajor < 22 && existsSync(localNode22)
    ? `"${localNode22}" ./node_modules/@capacitor/cli/bin/capacitor sync`
    : "npx cap sync";

execSync(capSyncCommand, { stdio: "inherit", cwd: root });
console.log("Build Capacitor gerado em out/ e sincronizado com android/.");
