import type { MetadataRoute } from "next";

import { courses } from "@/features/catalog/data";
import { events } from "@/features/events/data";
import { trainers } from "@/features/trainers/data";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/seo";

// Public pages only; account, auth, enroll, admin and dev pages stay out (see robots.ts).
const STATIC = [
  "",
  "/about",
  "/about/what-we-do",
  "/trainers",
  "/courses",
  "/events",
  "/membership",
  "/contact",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...STATIC,
    ...courses.map((c) => `/courses/${c.code}`),
    ...trainers.map((t) => `/trainers/${t.id}`),
    ...events.map((e) => `/events/${e.slug}`),
  ];
  const url = (locale: string, path: string) => new URL(`/${locale}${path}`, siteUrl).href;
  return paths.flatMap((path) =>
    routing.locales.map((locale) => ({
      url: url(locale, path),
      alternates: {
        languages: Object.fromEntries(routing.locales.map((l) => [l, url(l, path)])),
      },
    })),
  );
}
