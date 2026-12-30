import { describe, expect, it } from "vitest";

import { matchesAll, searchContent } from "./match";

describe("matchesAll", () => {
  it("needs every word, in any order, case ignored", () => {
    expect(matchesAll("Double Your Productivity With AI", "ai productivity")).toBe(true);
    expect(matchesAll("Double Your Productivity With AI", "ai tax")).toBe(false);
  });

  it("matches English words at a word start only", () => {
    expect(matchesAll("Contract details", "ai")).toBe(false);
    expect(matchesAll("Contract details", "deta")).toBe(true);
    expect(matchesAll("Code AI2601-101", "ai2601-101")).toBe(true);
  });

  it("matches Khmer anywhere, since Khmer has no spaces between words", () => {
    expect(matchesAll("វគ្គសិក្សាបច្ចេកវិទ្យា", "សិក្សា")).toBe(true);
  });

  it("matches nothing for a blank query", () => {
    expect(matchesAll("anything", "   ")).toBe(false);
  });
});

describe("searchContent", () => {
  it("finds courses by words from anywhere in the course, not only title or code", () => {
    expect(searchContent("AI productivity").courses.map((c) => c.code)).toContain("AI2601-101");
  });

  it("finds trainers by name and events by venue text", () => {
    expect(searchContent("keo dara").trainers.map((t) => t.id)).toEqual(["TRN-2026-00001"]);
    expect(searchContent("conference hall").events.length).toBeGreaterThan(0);
  });
});
