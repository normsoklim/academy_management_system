import type { MetadataRoute } from "next";

import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/seo";

const PRIVATE = [
  "account",
  "login",
  "register",
  "verify-email",
  "forgot-password",
  "reset-password",
  "accept-invitation",
  "enroll",
  "checkout",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/dev",
        ...PRIVATE.map((p) => `/*/${p}`),
        ...routing.locales.map((l) => `/${l}/learn`),
      ],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}
