import type { Metadata } from "next";
import { baseUrl } from "@/lib/codes";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/lib/i18n";
import { CONTACT, dialable, instagramUrl, telegramUrl, tiktokUrl } from "@/lib/site";

/**
 * What search engines and chat apps are told about each public page.
 *
 * Every public page goes through `pageMetadata`, so the four of them cannot
 * drift apart: each names itself as canonical, lists its two siblings in the
 * other languages plus an x-default, and carries the share image. Setting
 * `openGraph` on a page replaces what it would inherit, so the image has to be
 * named here rather than left to src/app/opengraph-image.tsx.
 */

export const SITE_NAME = "Scan & Smile";

const SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "Scan & Smile — one scan, a lifetime of memories.",
};

/** Open Graph wants language_TERRITORY. */
const OG_LOCALE: Record<Locale, string> = { en: "en_US", am: "am_ET", om: "om_ET" };

export function pageMetadata({
  lang,
  path,
  title,
  description,
}: {
  lang: Locale;
  /** The page's path under the language, "" for the homepage. */
  path: string;
  title: string;
  description: string;
}): Metadata {
  const url = `/${lang}${path}`;
  return {
    // `absolute` so the root layout's title can never be appended to it.
    title: { absolute: title },
    description,
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(LOCALES.map((l) => [l, `/${l}${path}`])),
        "x-default": `/${DEFAULT_LOCALE}${path}`,
      },
    },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      locale: OG_LOCALE[lang],
      alternateLocale: LOCALES.filter((l) => l !== lang).map((l) => OG_LOCALE[l]),
      type: "website",
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SHARE_IMAGE],
    },
  };
}

/** Ethiopian numbers as typed ("0925 804 393") in the +251 form schema.org expects. */
function internationalPhone(phone: string): string {
  const digits = dialable(phone);
  if (digits.startsWith("+")) return digits;
  return digits.startsWith("0") ? `+251${digits.slice(1)}` : digits;
}

/**
 * The business, for search engines: who you are, where, and how to reach you.
 * Sent on every public page. `sameAs` ties the site to the social accounts, so
 * a search for the name can show them together.
 */
export function businessJsonLd(lang: Locale, description: string) {
  const origin = baseUrl();
  const sameAs = [
    CONTACT.instagram && instagramUrl(CONTACT.instagram),
    CONTACT.tiktok && tiktokUrl(CONTACT.tiktok),
    CONTACT.telegram && telegramUrl(CONTACT.telegram),
  ].filter(Boolean);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LocalBusiness",
        "@id": `${origin}/#business`,
        name: SITE_NAME,
        url: `${origin}/${lang}`,
        description,
        image: `${origin}/opengraph-image`,
        telephone: internationalPhone(CONTACT.phone),
        ...(CONTACT.email ? { email: CONTACT.email } : {}),
        address: {
          "@type": "PostalAddress",
          addressLocality: "Addis Ababa",
          addressCountry: "ET",
        },
        areaServed: { "@type": "Country", name: "Ethiopia" },
        knowsLanguage: ["en", "am", "om"],
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        name: SITE_NAME,
        url: origin,
        inLanguage: LOCALES,
        publisher: { "@id": `${origin}/#business` },
      },
    ],
  };
}

/** A page's questions and answers, which search engines can show as such. */
export function faqJsonLd(items: ReadonlyArray<{ q: string; a: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
