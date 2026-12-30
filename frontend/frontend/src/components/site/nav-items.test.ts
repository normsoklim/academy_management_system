import { afterEach, describe, expect, it, vi } from "vitest";

import { parseCatalogQuery } from "@/features/catalog/query";

import { currentLink, isActive, isGroup, mainNav, type NavGroup } from "./nav-items";

const training = mainNav.find((e): e is NavGroup => isGroup(e) && e.key === "training")!;

describe("currentLink", () => {
  it("matches path and query exactly", () => {
    expect(currentLink(training.links, "/courses", "format=online_live")?.key).toBe(
      "onlineLearning",
    );
  });

  it("ignores the empty fields of the filter form", () => {
    const search = "format=online_live&from=&to=&minFee=&maxFee=&trainer=";
    expect(currentLink(training.links, "/courses", search)?.key).toBe("onlineLearning");
  });

  it("falls back to the bare path for other queries", () => {
    expect(currentLink(training.links, "/courses", "category=AI")?.key).toBe("allCourses");
    expect(currentLink(training.links, "/courses", "duration=short")?.key).toBe("allCourses");
    expect(currentLink(training.links, "/courses", "")?.key).toBe("allCourses");
  });

  it("returns nothing on unrelated pages", () => {
    expect(currentLink(training.links, "/about", "")).toBeUndefined();
  });
});

describe("isActive", () => {
  it("matches the prefix and its sub-pages, not look-alike paths", () => {
    expect(isActive("/about", ["/about"])).toBe(true);
    expect(isActive("/about/what-we-do", ["/about"])).toBe(true);
    expect(isActive("/aboutus", ["/about"])).toBe(false);
  });
});

describe("course links", () => {
  it("use filters the catalog understands", () => {
    const plain = JSON.stringify(parseCatalogQuery({}));
    const filtered = training.links.filter((l) => l.href.startsWith("/courses?"));
    expect(filtered).toHaveLength(1);
    for (const { href } of filtered) {
      const params = Object.fromEntries(new URLSearchParams(href.split("?")[1]));
      expect(JSON.stringify(parseCatalogQuery(params)), href).not.toBe(plain);
    }
  });
});

describe("certificate check", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["enabled", true],
    ["", false],
  ])("with the flag %j shows the link: %s", async (flag, shown) => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_CERTIFICATES", flag);
    vi.resetModules();
    const { mainNav: nav } = await import("./nav-items");
    const about = nav.find((e): e is NavGroup => isGroup(e) && e.key === "about")!;
    expect(about.links.some((l) => l.href === "/verify")).toBe(shown);
    expect(isActive("/verify", about.activePrefixes)).toBe(shown);
  });
});

describe("my learning", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["enabled", true],
    ["", false],
  ])("with the LMS flag %j shows the link: %s", async (flag, shown) => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_LMS", flag);
    vi.resetModules();
    const { mainNav: nav } = await import("./nav-items");
    expect(
      nav.some((e) => !isGroup(e) && e.key === "myLearning" && e.href === "/learn"),
    ).toBe(shown);
  });
});

describe("video courses", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    ["enabled", "online_video"],
    ["", undefined],
  ])("with the flag %j the link filters by %s", async (flag, format) => {
    vi.stubEnv("NEXT_PUBLIC_FEATURE_LMS", flag);
    vi.resetModules();
    const { mainNav: nav } = await import("./nav-items");
    const { parseCatalogQuery: parse } = await import("@/features/catalog/query");
    const links = nav.find((e): e is NavGroup => isGroup(e) && e.key === "training")!.links;
    const link = links.find((l) => l.key === "videoCourses");
    const query = Object.fromEntries(new URLSearchParams(link?.href.split("?")[1]));
    expect(Boolean(link)).toBe(Boolean(format));
    expect(parse(query).format).toBe(format);
  });
});
