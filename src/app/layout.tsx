import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Karla, Noto_Sans_Ethiopic, Noto_Serif_Ethiopic } from "next/font/google";
import { headers } from "next/headers";
import { baseUrl } from "@/lib/codes";
import { DEFAULT_LOCALE, LOCALE_HEADER, isLocale } from "@/lib/i18n";
import "./globals.css";

/*
 * Fonts are downloaded at build time and served from this site, rather than
 * fetched from Google by every visitor through a stylesheet that blocks the
 * first paint. That is a faster page — which search engines measure and rank
 * on — and one fewer third party a guest's phone has to reach.
 *
 * Each exposes a CSS variable that globals.css builds the font stacks from.
 * Noto Serif Ethiopic joins Fraunces for headings: the display face has no
 * ግዕዝ, and a heading that silently falls back to a UI font is the difference
 * between a designed page and a translated one. The Ethiopic faces are not
 * preloaded — the browser fetches them only when a page has Ethiopic text.
 */
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-fraunces",
  display: "swap",
});
const karla = Karla({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-karla",
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});
const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic"],
  variable: "--font-noto-sans-ethiopic",
  display: "swap",
  preload: false,
});
const notoSerifEthiopic = Noto_Serif_Ethiopic({
  subsets: ["ethiopic"],
  variable: "--font-noto-serif-ethiopic",
  display: "swap",
  preload: false,
});

const fontVariables = [fraunces, karla, plexMono, notoSansEthiopic, notoSerifEthiopic]
  .map((font) => font.variable)
  .join(" ");

export const metadata: Metadata = {
  // Turns relative metadata URLs — hreflang alternates, the share image —
  // into the absolute ones Telegram, WhatsApp and search engines require.
  metadataBase: new URL(baseUrl()),
  title: "Scan & Smile",
  description: "One scan, a lifetime of memories.",
  // Google Search Console's ownership check. Set GOOGLE_SITE_VERIFICATION to
  // the code from its "HTML tag" method; nothing is emitted while it is unset.
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

/**
 * `<html lang>` has to be true, and only middleware knows the answer this far
 * up — the `[lang]` segment lives two layouts below this one. Reading a header
 * here makes every page render per request, which is a real cost and a small
 * one: the pages that were static are four screens of text, and the rest of
 * the app was already dynamic.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = (await headers()).get(LOCALE_HEADER);

  return (
    <html
      lang={isLocale(locale ?? undefined) ? locale! : DEFAULT_LOCALE}
      className={fontVariables}
    >
      <body>{children}</body>
    </html>
  );
}
