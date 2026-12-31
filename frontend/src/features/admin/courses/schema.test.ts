import { describe, expect, it } from "vitest";

import {
  courseFormSchema,
  courseRequestSchema,
  isoToLocalInput,
  localInputToIso,
  startYearOf,
} from "./schema";

const validForm = {
  title: "Tax Compliance Fundamentals",
  category: "TAX",
  level: "preliminary",
  part: "1",
  mode: "in_person",
  durationKind: "short",
  durationLabel: "1 day",
  language: "km",
  audience: ["sme"],
  certificate: true,
  fee: 35,
  summary: "Registration, monthly filings and records to keep.",
  startsAt: "2027-01-23T08:30",
  endsAt: "2027-01-23T16:00",
  deadline: "2027-01-20T17:00",
  capacity: 20,
  trainerId: "",
  venue: "Ann & Associates Academy",
  objectives: [],
  skills: "",
  outline: [],
  agenda: [],
} as const;

const firstIssue = (result: ReturnType<typeof courseFormSchema.safeParse>) => {
  if (result.success) return null;
  const issue = result.error.issues[0];
  return { field: String(issue.path[0]), message: issue.message };
};

describe("courseFormSchema", () => {
  it("accepts a complete course form", () => {
    expect(courseFormSchema.safeParse(validForm).success).toBe(true);
  });

  it("accepts a webinar without a preliminary part or trainer", () => {
    expect(
      courseFormSchema.safeParse({
        ...validForm,
        level: "intermediate",
        part: "",
        mode: "online_live",
        trainerId: "",
        venue: "Zoom",
        certificate: false,
      }).success,
    ).toBe(true);
  });

  it("requires a part for preliminary courses", () => {
    expect(firstIssue(courseFormSchema.safeParse({ ...validForm, part: "4" }))).toEqual({
      field: "part",
      message: "partInvalid",
    });
  });

  it("reports missing or invalid required fields with message keys", () => {
    const result = courseFormSchema.safeParse({
      ...validForm,
      title: " ",
      fee: -1,
      capacity: 0,
      audience: [],
      venue: "",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    const byField = Object.fromEntries(
      result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
    );
    expect(byField).toMatchObject({
      title: "titleRequired",
      fee: "feeInvalid",
      capacity: "capacityInvalid",
      audience: "audienceRequired",
      venue: "venueRequired",
    });
  });

  it("checks dates: end must be after start and deadline not after start", () => {
    expect(
      firstIssue(
        courseFormSchema.safeParse({
          ...validForm,
          startsAt: "2027-01-23T16:00",
          endsAt: "2027-01-23T16:00",
        }),
      ),
    ).toEqual({ field: "endsAt", message: "endsAtBeforeStart" });
    expect(
      firstIssue(
        courseFormSchema.safeParse({
          ...validForm,
          deadline: "2027-01-24T08:00",
        }),
      ),
    ).toEqual({ field: "deadline", message: "deadlineAfterStart" });
    expect(
      firstIssue(courseFormSchema.safeParse({ ...validForm, startsAt: "2027-01-23" })),
    ).toEqual({ field: "startsAt", message: "startsAtInvalid" });
  });
});

const validRequest = {
  ...validForm,
  part: 1,
  startsAt: "2027-01-23T08:30:00+07:00",
  endsAt: "2027-01-23T16:00:00+07:00",
  deadline: "2027-01-20T17:00:00+07:00",
  trainerId: null,
  skills: [],
};

describe("courseRequestSchema", () => {
  it("accepts the API payload with ISO timestamps", () => {
    expect(courseRequestSchema.safeParse(validRequest).success).toBe(true);
  });

  it("treats a list that was not sent as an error, never as empty", () => {
    const body: Record<string, unknown> = { ...validRequest };
    for (const key of ["objectives", "skills", "outline", "agenda"]) delete body[key];
    const result = courseRequestSchema.safeParse(body);
    expect(
      result.error?.issues.map((issue) => `${String(issue.path[0])}:${issue.message}`),
    ).toEqual(
      expect.arrayContaining([
        "objectives:contentRequired",
        "skills:contentRequired",
        "outline:contentRequired",
        "agenda:contentRequired",
      ]),
    );
  });

  it("requires part to match the level", () => {
    expect(courseRequestSchema.safeParse({ ...validRequest, part: null }).success).toBe(false);
    expect(
      courseRequestSchema.safeParse({ ...validRequest, level: "advanced", part: 1 }).success,
    ).toBe(false);
  });

  it("checks date order and trainer id format", () => {
    const result = courseRequestSchema.safeParse({
      ...validRequest,
      startsAt: "2027-01-23T16:00:00+07:00",
      endsAt: "2027-01-23T15:00:00+07:00",
      trainerId: "nobody",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    const keys = result.error.issues.map((issue) => `${String(issue.path[0])}:${issue.message}`);
    expect(keys).toContain("endsAt:endsAtBeforeStart");
    expect(keys).toContain("trainerId:trainerInvalid");
  });
});

describe("date conversion helpers", () => {
  it("round-trips Cambodia local time and ISO timestamps", () => {
    expect(localInputToIso("2027-01-23T08:30")).toBe("2027-01-23T08:30:00+07:00");
    expect(isoToLocalInput("2027-01-23T08:30:00+07:00")).toBe("2027-01-23T08:30");
    expect(isoToLocalInput("2027-01-23T01:30:00Z")).toBe("2027-01-23T08:30");
    expect(isoToLocalInput("not-a-date")).toBe("");
  });

  it("takes the four-digit start year and falls back when empty", () => {
    expect(startYearOf("2027-01-23T08:30")).toBe(2027);
    expect(startYearOf("", 2026)).toBe(2026);
  });
});
