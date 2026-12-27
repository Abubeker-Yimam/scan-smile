import type { MetadataRoute } from "next";
import { baseUrl } from "@/lib/codes";
import { LOCALES } from "@/lib/i18n";
import { SITE_NAV } from "@/lib/site";

/**
 * Every public page in every language, each listing its two siblings, so a
 * search engine files `/en/about`, `/am/about` and `/om/about` as one page in
 * three languages rather than three pages competing with each other.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = baseUrl();
  const paths = ["", ...SITE_NAV.map((item) => item.path)];

  return paths.flatMap((path) =>
    LOCALES.map((locale) => ({
      url: `${origin}/${locale}${path}`,
      changeFrequency: "monthly" as const,
      priority: path === "" ? 1 : 0.7,
      alternates: {
        languages: Object.fromEntries(LOCALES.map((l) => [l, `${origin}/${l}${path}`])),
      },
    }))
  );
}
