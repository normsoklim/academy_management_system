import { describe, expect, it } from "vitest";

import type { AcademyEvent } from "./data";
import { splitEvents } from "./split";

const ev = (slug: string, startsAt: string, endsAt: string): AcademyEvent => ({
  slug,
  title: slug,
  category: "AI",
  type: "Talk",
  startsAt,
  endsAt,
  venue: "Example",
  summary: "",
  description: [],
});

describe("splitEvents", () => {
  const now = Date.parse("2027-01-10T00:00:00+07:00");
  const a = ev("a", "2027-02-01T09:00:00+07:00", "2027-02-01T10:00:00+07:00");
  const b = ev("b", "2027-01-15T09:00:00+07:00", "2027-01-15T10:00:00+07:00");
  const c = ev("c", "2026-11-01T09:00:00+07:00", "2026-11-01T10:00:00+07:00");
  const d = ev("d", "2026-12-01T09:00:00+07:00", "2026-12-01T10:00:00+07:00");

  it("orders both lists", () => {
    const r = splitEvents([a, c, b, d], now);
    expect(r.upcoming.map((e) => e.slug)).toEqual(["b", "a"]);
    expect(r.past.map((e) => e.slug)).toEqual(["d", "c"]);
  });

  it("treats an event ending exactly now as upcoming", () => {
    const e = ev("e", "2027-01-09T00:00:00+07:00", "2027-01-10T00:00:00+07:00");
    expect(splitEvents([e], now).upcoming).toEqual([e]);
  });

  it("handles empty input", () => {
    expect(splitEvents([], now)).toEqual({ upcoming: [], past: [] });
  });
});
