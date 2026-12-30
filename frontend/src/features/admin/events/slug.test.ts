import { describe, expect, it } from "vitest";

import { nextEventSlug } from "./slug";

describe("nextEventSlug", () => {
  it("joins title words and the start year", () => {
    expect(nextEventSlug("Tax Updates 2027: Breakfast Talk!", 2027, [])).toBe(
      "tax-updates-2027-breakfast-talk-2027",
    );
    expect(nextEventSlug("  HR Leaders — Roundtable  ", 2026, [])).toBe(
      "hr-leaders-roundtable-2026",
    );
  });

  it("adds -2, -3 when the slug is taken", () => {
    const taken = ["ai-day-2027", "ai-day-2027-2"];
    expect(nextEventSlug("AI Day", 2027, taken)).toBe("ai-day-2027-3");
  });

  it("falls back to 'event' when the title has no Latin letters or digits", () => {
    expect(nextEventSlug("សិក្ខាសាលា", 2027, [])).toBe("event-2027");
  });
});
