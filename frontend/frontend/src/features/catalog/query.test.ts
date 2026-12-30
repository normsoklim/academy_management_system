import { describe, expect, it } from "vitest";

import { videoCourses } from "../learning/data";
import { courses } from "./data";
import {
  catalogHref,
  catalogItems,
  filterCourses,
  filterVideos,
  paginate,
  parseCatalogQuery,
  sortCourses,
  type RawParams,
} from "./query";

const run = (p: RawParams = {}) => filterCourses(parseCatalogQuery(p)).map((c) => c.code);

describe("parseCatalogQuery", () => {
  it("returns defaults for an empty query", () => {
    const q = parseCatalogQuery({});
    expect(q).toMatchObject({ q: "", level: [], sort: "start", view: "grid", page: 1 });
    expect(q.category).toBeUndefined();
  });
  it("accepts good values", () => {
    const q = parseCatalogQuery({
      category: "AI",
      format: "hybrid",
      level: ["advanced", "preliminary"],
      from: "2027-01-01",
      minFee: "10",
      trainer: "TRN-2026-00001",
      sort: "fee",
      view: "list",
      page: "2",
    });
    expect(q).toMatchObject({ category: "AI", format: "hybrid", from: "2027-01-01", minFee: 10 });
    expect(q).toMatchObject({ trainer: "TRN-2026-00001", sort: "fee", view: "list", page: 2 });
    expect(q.level).toEqual(["preliminary", "advanced"]);
  });
  it("ignores bad values", () => {
    const q = parseCatalogQuery({
      category: "XX",
      format: "x",
      level: "nope",
      from: "2027-13-40",
      minFee: "-5",
      maxFee: "abc",
      trainer: "bob",
      sort: "random",
      view: "table",
      page: "0",
    });
    expect(q).toMatchObject({ level: [], sort: "start", view: "grid", page: 1 });
    expect([q.category, q.format, q.from, q.minFee, q.maxFee, q.trainer]).toEqual(
      Array(6).fill(undefined),
    );
  });
});

describe("filterCourses", () => {
  it("returns all 19 courses with no filter", () => expect(run()).toHaveLength(19));
  it("searches title, code and trainer name", () => {
    expect(run({ q: "cash flow" })).toEqual(["BUS2703-101"]);
    expect(run({ q: "ai2601" })).toEqual(["AI2601-101"]);
    expect(run({ q: "chan rithy" })).toHaveLength(3);
  });
  it("filters by category and format", () => {
    expect(run({ category: "TAX" })).toHaveLength(3);
    expect(run({ format: "online_live" })).toHaveLength(6);
    expect(run({ category: "AI", format: "hybrid" })).toEqual(["AI2701-201"]);
  });
  it("filters by level, duration, language and audience", () => {
    expect(run({ level: "advanced" })).toEqual(["LAW2702-301"]);
    expect(run({ duration: "long" })).toHaveLength(4);
    expect(run({ lang: "en" })).toContain("HR2701-101");
    expect(run({ audience: "startup" }).length).toBeGreaterThan(0);
  });
  it("filters by date range (inclusive) and fee", () => {
    expect(run({ from: "2026-12-20", to: "2026-12-21" })).toEqual(["AI2601-101", "AI2602-101"]);
    expect(run({ minFee: "90" })).toEqual(["LAW2702-301"]);
    expect(run({ maxFee: "10" })).toHaveLength(6);
  });
  it("filters by trainer", () => {
    expect(run({ trainer: "TRN-2026-00004" })).toHaveLength(3);
  });
  it("filters by availability; waitlist includes closed", () => {
    expect(run({ avail: "few" })).toEqual(["AI2602-101", "HR2702-201"]);
    expect(run({ avail: "waitlist" })).toEqual(["LAW2702-301", "BUS2702-101"]);
    expect(run({ avail: "certificate" })).toHaveLength(13);
  });
  it("can ignore the category for chip counts", () => {
    const q = parseCatalogQuery({ category: "AI", format: "online_live" });
    expect(filterCourses(q, true)).toHaveLength(6);
  });
});

describe("sortCourses", () => {
  it("sorts by start date, newest, fee and code", () => {
    expect(sortCourses(courses, "start")[0].code).toBe("AI2601-101");
    expect(sortCourses(courses, "newest")[0].code).toBe("BUS2703-101");
    expect(sortCourses(courses, "fee")[0].fee).toBe(10);
    expect(sortCourses(courses, "code")[0].code).toBe("AI2601-101");
  });
});

describe("video courses in the catalog", () => {
  const items = (p: RawParams = {}) =>
    catalogItems(parseCatalogQuery(p), false, videoCourses).map((c) => c.code);
  const videos = (p: RawParams) => filterVideos(parseCatalogQuery(p)).map((c) => c.category);

  it("goes after every two scheduled courses, which keep their date order", () => {
    const all = items();
    expect(all).toHaveLength(25);
    expect(new Set(all).size).toBe(25);
    const isVideo = all.map((code) => videoCourses.some((v) => v.code === code));
    expect(isVideo.flatMap((video, i) => (video ? [i] : []))).toEqual([2, 5, 8, 11, 14, 17]);
    expect(all.filter((_, i) => !isVideo[i])).toEqual(
      sortCourses(courses, "start").map((c) => c.code),
    );
  });
  it("sorts with the scheduled courses by fee", () => {
    const fees = catalogItems(parseCatalogQuery({ sort: "fee" }), false, videoCourses);
    expect(fees.map((c) => c.fee)).toEqual(fees.map((c) => c.fee).sort((a, b) => a - b));
  });
  it("follows the filters that fit a course without a date", () => {
    expect(videos({ category: "TAX" })).toEqual(["TAX"]);
    expect(videos({ q: "chan rithy" })).toEqual(["LAW"]);
    expect(videos({ trainer: "TRN-2026-00004" })).toEqual(["IT"]);
    expect(videos({ maxFee: "15" })).toEqual(["IT"]);
    expect(videos({ format: "online_video" })).toHaveLength(6);
    expect(videos({ level: "preliminary" })).toEqual(["TAX"]);
    expect(videos({ avail: ["open", "certificate"] })).toHaveLength(6);
    for (const p of [
      { format: "hybrid" },
      { from: "2027-01-01" },
      { avail: "few" },
      { lang: "en" },
    ])
      expect(videos(p), JSON.stringify(p)).toEqual([]);
  });
});

describe("paginate", () => {
  it("returns 9 per page and clamps the page", () => {
    expect(paginate(courses, 1).items).toHaveLength(9);
    expect(paginate(courses, 3)).toMatchObject({ page: 3, totalPages: 3 });
    expect(paginate(courses, 3).items).toHaveLength(1);
    expect(paginate(courses, 99).page).toBe(3);
    expect(paginate([], 5)).toMatchObject({ page: 1, totalPages: 1, items: [] });
  });
});

describe("catalogHref", () => {
  it("keeps other params and resets the page", () => {
    const q = parseCatalogQuery({ q: "tax", view: "list", page: "2" });
    expect(catalogHref(q, { category: "TAX" })).toBe("/courses?q=tax&category=TAX&view=list");
    expect(catalogHref(q, { page: 3 })).toBe("/courses?q=tax&view=list&page=3");
    expect(catalogHref(parseCatalogQuery({}))).toBe("/courses");
  });
});
