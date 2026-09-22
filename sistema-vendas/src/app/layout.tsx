import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
// src/app/layout.tsx
import { AuthProvider } from "./providers";
import { auth } from "@/lib/auth";
import Link from "next/link";
import { LogoutButton } from "@/components/ui/logout-button";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          {session?.user && (
            <header className="flex items-center justify-between border-b bg-white px-6 py-3 shadow-sm">
              <Link href="/dashboard" className="text-sm font-semibold text-gray-900 hover:text-blue-600">
                Dashboard
              </Link>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900">{session.user.name}</p>
                  <p className="text-xs text-gray-500">Perfil: {session.user.role}</p>
                </div>
                <LogoutButton />
              </div>
            </header>
          )}
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sistema de Vendas",
  description: "Gestao de vendas, estoque, clientes e entregas.",
};
