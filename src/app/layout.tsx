import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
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
  // Reading the nonce opts this route into dynamic rendering so every response gets a fresh CSP nonce.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" data-nonce-present={nonce ? "true" : "false"}>
      <body>{children}</body>
    </html>
  );
}
