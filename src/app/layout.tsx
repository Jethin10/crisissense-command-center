import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrisisSense Command · AI emergency triage",
  description: "Decision-support prototype that turns multilingual disaster messages into a ranked, explainable, human-verified action queue.",
  applicationName: "CrisisSense Command",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#101318" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Render per request so Next.js can stamp the middleware's fresh CSP nonce onto every script tag.
  await connection();
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
