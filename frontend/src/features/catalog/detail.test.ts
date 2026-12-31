import { describe, expect, it } from "vitest";

import { courses } from "./data";
import {
  batchesOf,
  calendarLinks,
  getCourse,
  getDetail,
  otherWebinars,
  relatedCourses,
} from "./detail";

describe("course detail helpers", () => {
  it("groups batches of the same course by category, level-part and title, soonest first", () => {
    const course = getCourse("AI2602-101")!;
    expect(batchesOf(course).map((c) => c.code)).toEqual(["AI2601-101", "AI2602-101"]);
  });

  it("does not group a different course in the same category", () => {
    expect(batchesOf(getCourse("AI2701-201")!).map((c) => c.code)).toEqual(["AI2701-201"]);
  });

  it("lists other webinars only, without the current one", () => {
    const course = getCourse("LAW2703-101")!;
    const more = otherWebinars(course);
    expect(more).toHaveLength(5);
    expect(more.every((c) => c.mode === "online_live" && c.code !== course.code)).toBe(true);
  });

  it("suggests open courses of the same department first, one batch each", () => {
    const course = getCourse("LAW2701-101")!;
    const codes = relatedCourses(course).map((c) => c.code);
    expect(codes[0]).toBe("LAW2702-301");
    expect(codes).toHaveLength(6);
    expect(codes).toContain("AI2602-101");
    expect(codes).not.toContain("AI2601-101"); // the earlier batch of the same course
    expect(codes).not.toContain("BUS2702-101"); // closed
  });

  it("has an outline or an agenda for every course", () => {
    for (const { code, mode } of courses) {
      const { outline, agenda, skills } = getDetail(code);
      expect([code, mode === "online_live" ? agenda : outline]).not.toContain(undefined);
      expect([code, skills]).not.toContain(undefined);
    }
  });

  it("returns undefined for an unknown code", () => {
    expect(getCourse("XX0000-000")).toBeUndefined();
  });
});

describe("calendarLinks", () => {
  const links = calendarLinks(getCourse("LAW2703-101")!);

  it("puts UTC start and end in the Google link", () => {
    const url = new URL(links.google);
    expect(url.searchParams.get("dates")).toBe("20270127T050000Z/20270127T060000Z");
    expect(url.searchParams.get("text")).toContain("LAW2703-101");
  });

  it("builds a valid .ics event with escaped text", () => {
    const ics = decodeURIComponent(links.ics.split(",").slice(1).join(","));
    expect(ics).toContain("DTSTART:20270127T050000Z\r\nDTEND:20270127T060000Z");
    expect(ics).toMatch(/^BEGIN:VCALENDAR[\s\S]*END:VCALENDAR$/);
    expect(ics).toContain("lease and service"); // commas are escaped as "\,"
    expect(ics).toContain("supplier\\, lease");
  });
});
