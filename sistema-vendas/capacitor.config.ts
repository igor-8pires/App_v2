import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "br.com.sistemavendas.app",
  appName: "Sistema Vendas",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
};

export default config;
