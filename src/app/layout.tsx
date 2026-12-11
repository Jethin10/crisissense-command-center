import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
// Self-hosted fonts (no third-party requests, CSP font-src 'self'). Indic faces load only for Bengali/Devanagari glyphs via unicode-range.
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource/noto-sans-bengali/400.css";
import "@fontsource/noto-sans-bengali/600.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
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
    { media: "(prefers-color-scheme: light)", color: "#f3f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#07090d" },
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
