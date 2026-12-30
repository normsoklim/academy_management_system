import { describe, expect, it } from "vitest";

import { matchesPaymentFilters, parsePaymentFilters } from "./filters";

const parse = (query: string) => parsePaymentFilters(new URLSearchParams(query));
const payment = {
  type: "enrollment",
  status: "paid",
  method: "khqr",
  courseCode: "AI2601-101",
  // 00:30 on 17 December in Cambodia.
  createdAt: "2026-12-16T17:30:00.000Z",
} as const;

describe("parsePaymentFilters", () => {
  it("drops unknown values, and the statuses that only the queue shows", () => {
    const none = { status: "", method: "", course: "", from: "", to: "" };
    expect(parse("status=nope&method=card&from=17-12-2026")).toEqual(none);
    expect(parse("status=pending_verification")).toEqual(none);
    expect(parse("status=under_review")).toEqual(none);
  });

  it("ignores the course on the memberships list", () => {
    expect(parse("course=AI2601-101").course).toBe("AI2601-101");
    expect(parse("type=membership&course=AI2601-101").course).toBe("");
  });
});

describe("matchesPaymentFilters", () => {
  it.each([
    ["", true],
    ["status=paid&method=khqr&course=AI2601-101&from=2026-12-17&to=2026-12-17", true],
    ["status=refunded", false],
    ["method=bank_transfer", false],
    ["course=HR2701-101", false],
    ["to=2026-12-16", false],
    ["from=2026-12-18", false],
  ])("%s gives %s", (query, expected) => {
    expect(matchesPaymentFilters(payment, parse(query))).toBe(expected);
  });

  it("keeps memberships when a course is chosen", () => {
    const membership = { ...payment, type: "membership", courseCode: null } as const;
    expect(matchesPaymentFilters(membership, parse("course=AI2601-101"))).toBe(true);
  });
});
