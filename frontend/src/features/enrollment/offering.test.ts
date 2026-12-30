import { describe, expect, it } from "vitest";

import { courses, type Course } from "../catalog/data";
import { enrollableCourses, enrollHref, loginToEnrollHref } from "./offering";

describe("enrollableCourses", () => {
  it("leaves out closed batches and sorts by start date then code", () => {
    const sample = [
      { code: "B", status: "open", startsAt: "2027-02-01T09:00:00+07:00" },
      { code: "C", status: "closed", startsAt: "2027-01-01T09:00:00+07:00" },
      { code: "A", status: "waitlist", startsAt: "2027-02-01T09:00:00+07:00" },
    ] as Course[];
    expect(enrollableCourses(sample).map((c) => c.code)).toEqual(["A", "B"]);
    expect(enrollableCourses().some((c) => c.status === "closed")).toBe(false);
    expect(enrollableCourses()).toHaveLength(courses.filter((c) => c.status !== "closed").length);
  });
});

describe("enrollment links", () => {
  it("keeps the batch code in the enrollment link", () => {
    expect(enrollHref("AI2602-101")).toBe("/enroll?course=AI2602-101");
    expect(enrollHref("")).toBe("/enroll");
    expect(enrollHref(null)).toBe("/enroll");
  });

  it("sends people back to the same enrollment after login", () => {
    expect(loginToEnrollHref("AI2602-101", "en")).toBe(
      "/login?next=%2Fen%2Fenroll%3Fcourse%3DAI2602-101",
    );
    expect(loginToEnrollHref(undefined, "km")).toBe("/login?next=%2Fkm%2Fenroll");
  });
});
