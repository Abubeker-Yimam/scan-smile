import type { MetadataRoute } from "next";
import { baseUrl } from "@/lib/codes";

/**
 * The public site is for finding; everything behind it is not. Guest pages are
 * kept out twice over — disallowed here, and sent with `X-Robots-Tag: noindex`
 * from next.config.ts — since a crawler that ignores one usually honours the
 * other, and a guest's name and table showing up in search is the one leak
 * this app cannot take back.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/g/", "/admin", "/api/", "/media/", "/uploads/"],
    },
    sitemap: `${baseUrl()}/sitemap.xml`,
  };
}
