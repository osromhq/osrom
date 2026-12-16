import type { Metadata, Viewport } from "next";
import { Archivo, Jost, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers/Providers";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"], display: "swap" });
// Wordmark only.
const jost = Jost({ variable: "--font-jost", subsets: ["latin"], weight: "400", display: "swap" });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "OSROM — Beyond the Classical Era", template: "%s — OSROM" },
  description:
    "Post-quantum cryptography infrastructure research for Robinhood Chain: ML-KEM, ML-DSA and SLH-DSA tools in the browser, an on-chain key registry and an experimental hybrid account.",
  applicationName: "OSROM",
  // Absolute base for social preview images. Set NEXT_PUBLIC_SITE_URL if the domain changes.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://osrom.xyz"),
  openGraph: { type: "website", siteName: "OSROM", title: "OSROM — Beyond the Classical Era" },
  twitter: { card: "summary_large_image", title: "OSROM — Beyond the Classical Era" },
};

export const viewport: Viewport = { themeColor: "#08090B", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} ${jost.variable} ${plexMono.variable}`}>
      <body>
        <Providers>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
