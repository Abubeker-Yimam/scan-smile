import { randomInt } from "crypto";

/**
 * No 0/O, 1/I/L, 5/S, U/V — the code is printed under the QR so a host can
 * read it off a card and find the guest, and it gets read out loud at tables.
 */
const ALPHABET = "ABCDEFGHJKMNPQRTWXY2346789";

export function generateCode(length = 7): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/**
 * Absolute URL a guest's QR code points at.
 *
 * Read at runtime, never inlined at build: moving the site to a new domain is
 * an env-var change and a restart, not a rebuild of every code. Only ever
 * called on the server, so the value stays out of the client bundle.
 */
export function guestUrl(code: string): string {
  return `${baseUrl()}/g/${code}`;
}

/**
 * The site's own origin, with no trailing slash: the configured base URL, then
 * the production domain Vercel reports, then localhost. Also what absolute
 * links in metadata, the sitemap and robots.txt are built from.
 */
export function baseUrl(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const configured =
    process.env.APP_BASE_URL ??
    process.env.NEXT_PUBLIC_BASE_URL ??
    (vercel ? `https://${vercel}` : "http://localhost:3000");
  return configured.replace(/\/$/, "");
}

/**
 * The sample guest behind the card on the public homepage. Anyone can scan it,
 * so its page is a showroom: scans are not counted and nothing can be uploaded
 * to its event — otherwise every visitor could post to a page every later
 * visitor sees. Created by `prisma/seed.ts`.
 */
export const DEMO_CODE = "DEMO247";
