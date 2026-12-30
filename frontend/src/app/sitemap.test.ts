import { describe, expect, it } from "vitest";

import { courses } from "@/features/catalog/data";
import { routing } from "@/i18n/routing";

import robots from "./robots";
import sitemap from "./sitemap";

describe("sitemap", () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);

  it("lists every course in every language, with hreflang alternates", () => {
    for (const c of courses) {
      for (const l of routing.locales)
        expect(urls).toContain(`http://localhost:3000/${l}/courses/${c.code}`);
    }
    const about = entries.find((e) => e.url.endsWith("/en/about"));
    expect(about?.alternates?.languages).toEqual(
      Object.fromEntries(routing.locales.map((l) => [l, `http://localhost:3000/${l}/about`])),
    );
  });

  it("leaves out private pages, which robots.txt also blocks", () => {
    expect(urls.some((u) => /\/(dev|admin|account|login|enroll)\b/.test(u))).toBe(false);
    expect(robots().rules).toMatchObject({
      disallow: expect.arrayContaining(["/admin", "/*/account"]),
    });
  });
});
