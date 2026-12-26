import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OSWAR Teck — Agentic CRM (Lead Intelligence)",
  description:
    "Lead discovery and predictive-maintenance qualification portal (demo environment using fictional data).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
