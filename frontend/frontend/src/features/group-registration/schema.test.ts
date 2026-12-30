import { describe, expect, it } from "vitest";

import { groupSchema } from "./schema";

const person = (n: number) => ({
  name: `Person ${n}`,
  email: `person${n}@example.com`,
  phone: "012-000-100",
  organization: "",
  position: "",
});
const { name, email, phone, organization } = person(0);
const organizer = { name, email, phone, organization };
const group = (attendeeCount: number, listed = attendeeCount) => ({
  courseCode: "TAX2701-101",
  organizer,
  attendeeCount,
  attendees: Array.from({ length: listed }, (_, i) => person(i)),
});
const issues = (input: unknown) =>
  groupSchema.safeParse(input).error?.issues.map((i) => [i.path.join("."), i.message]) ?? [];

describe("groupSchema", () => {
  it("needs one attendee per seat, and 2 or more", () => {
    expect(issues(group(2))).toEqual([]);
    expect(issues(group(19))).toEqual([]);
    expect(issues(group(3, 2))).toEqual([["attendeeCount", "attendeeCountInvalid"]]);
    expect(issues(group(1))).toEqual([["attendeeCount", "attendeeCountInvalid"]]);
  });

  it("lets a group of 20 or more leave the names out", () => {
    expect(issues(group(20, 0))).toEqual([]);
    expect(issues(group(19, 0))).toEqual([["attendeeCount", "attendeeCountInvalid"]]);
  });

  it("refuses the same email twice, whatever its case", () => {
    const input = group(2);
    input.attendees[1]!.email = "PERSON0@example.com";
    expect(issues(input)).toEqual([["attendees.1.email", "attendeeEmailDuplicate"]]);
  });
});
