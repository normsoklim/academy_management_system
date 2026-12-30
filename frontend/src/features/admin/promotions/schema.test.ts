import { describe, expect, it } from "vitest";

import { courseChoices, simulateBody } from "./schema";

describe("price check request", () => {
  const values = {
    courseCode: "AI2601-101",
    attendeeCount: 1,
    freeCourseCode: "",
    asMember: true,
    at: "2027-01-06T23:30",
  };

  it("sends Cambodia time with its offset and no empty free course", () => {
    expect(JSON.parse(simulateBody(values))).toEqual({
      courseCode: "AI2601-101",
      attendeeCount: 1,
      asMember: true,
      at: "2027-01-06T23:30:00+07:00",
    });
    expect(simulateBody({ ...values, at: "" })).toBe("");
  });
});

describe("course picker", () => {
  it("offers published courses and keeps every saved code", () => {
    const courses = [
      { code: "A", status: "published" },
      { code: "B", status: "draft" },
      { code: "C", status: "archived" },
    ];
    expect(courseChoices(courses, []).map((c) => c.code)).toEqual(["A"]);
    expect(courseChoices(courses, ["C", "D", "D"]).map((c) => c.code)).toEqual(["A", "C", "D"]);
  });
});
