import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "B2 GEO/SEO Analyzer",
  description: "Auditoria de visibilidade digital para SEO e mecanismos generativos de IA",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
