import { describe, expect, it } from "vitest";

import { formatCourseCode, levelPartCode, nextCourseCode, parseCourseCode } from "./code";

describe("course code helpers", () => {
  it("formats level and part codes", () => {
    expect(levelPartCode("preliminary", 1)).toBe(101);
    expect(levelPartCode("preliminary", 2)).toBe(102);
    expect(levelPartCode("preliminary", 3)).toBe(103);
    expect(levelPartCode("intermediate", null)).toBe(201);
    expect(levelPartCode("advanced", null)).toBe(301);
    expect(levelPartCode("expert", null)).toBe(401);
  });

  it("formats CATEGORY + YY + BB - LPP", () => {
    expect(
      formatCourseCode({ category: "AI", level: "preliminary", part: 1, year: 2027, batch: 4 }),
    ).toBe("AI2704-101");
    expect(
      formatCourseCode({ category: "LAW", level: "advanced", part: null, year: 2027, batch: 1 }),
    ).toBe("LAW2701-301");
  });

  it("parses valid codes and ignores unknown categories or shapes", () => {
    expect(parseCourseCode("TAX2702-201")).toEqual({
      category: "TAX",
      year: 27,
      batch: 2,
      lpp: 201,
    });
    expect(parseCourseCode("XYZ2701-101")).toBeNull();
    expect(parseCourseCode("AI2701")).toBeNull();
  });

  it("counts batches across levels for the same category and year", () => {
    const existingCodes = [
      "AI2601-101",
      "AI2602-101",
      "AI2701-201",
      "TAX2701-101",
      "TAX2702-201",
      "TAX2703-101",
    ];
    expect(
      nextCourseCode({
        existingCodes,
        category: "AI",
        level: "preliminary",
        part: 1,
        year: 2027,
      }),
    ).toBe("AI2702-101");
    expect(
      nextCourseCode({
        existingCodes,
        category: "TAX",
        level: "preliminary",
        part: 2,
        year: 2027,
      }),
    ).toBe("TAX2704-102");
  });

  it("starts at batch 01 when the category and year are new", () => {
    expect(
      nextCourseCode({
        existingCodes: ["AI2601-101", "LAW2701-101"],
        category: "HR",
        level: "expert",
        part: null,
        year: 2028,
      }),
    ).toBe("HR2801-401");
  });

  it("keeps archived and deleted codes reserved because they are in the existing list", () => {
    expect(
      nextCourseCode({
        existingCodes: ["HR2601-101"],
        category: "HR",
        level: "preliminary",
        part: 1,
        year: 2026,
      }),
    ).toBe("HR2602-101");
  });
});
