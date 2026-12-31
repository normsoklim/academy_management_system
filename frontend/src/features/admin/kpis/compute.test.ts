import { describe, expect, it } from "vitest";

import { buildKpis, change, parseRange, rangeBefore, type KpiReports } from "./compute";

const now = new Date("2026-12-31T03:00:00Z");
const parse = (query: string) => parseRange(new URLSearchParams(query), now);

describe("the dates", () => {
  const usual = { from: "2026-10-01", to: "2026-12-31" };

  it("starts with the last three months and drops dates that make no sense", () => {
    for (const query of ["", "from=x&to=y", "from=0002-12-01", "from=2026-02-31"])
      expect(parse(query)).toEqual(usual);
    expect(parse("from=2026-12-20&to=2026-12-10")).toEqual(usual);
  });

  it("keeps chosen dates, but never goes past today in Cambodia", () => {
    expect(parse("from=2026-11-01&to=2026-11-30")).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(parse("from=2026-12-01&to=2027-06-01").to).toBe("2026-12-31");
    expect(parseRange(new URLSearchParams(), new Date("2026-12-31T18:00:00Z")).to).toBe(
      "2027-01-01",
    );
  });

  it.each([
    ["2026-11-01", "2026-11-30", "2026-10-02", "2026-10-31"],
    ["2027-01-01", "2027-01-01", "2026-12-31", "2026-12-31"],
    ["2028-03-01", "2028-03-31", "2028-01-30", "2028-02-29"],
  ])("compares %s to %s with the same number of days before", (from, to, beforeFrom, beforeTo) => {
    expect(rangeBefore({ from, to })).toEqual({ from: beforeFrom, to: beforeTo });
  });
});

describe("the change", () => {
  it.each([
    ["count", 12, 10, 20],
    ["count", 5, 0, null],
    ["cents", 5000, -100, null],
    ["cents", -5000, 10000, -150],
    ["percent", 82.5, 80, 2.5],
    ["percent", 50, 0, 50],
    ["percent", null, 80, null],
    ["percent", 80, null, null],
    ["count", 5, undefined, null],
  ] as const)("%s from %s, before %s, is %s", (unit, value, before, expected) => {
    expect(change({ key: "k", unit, now: value, before })).toBe(expected);
  });
});

describe("the cards", () => {
  const range = { from: "2026-12-01", to: "2026-12-31" };
  const summary = {
    totalRegistrations: 3,
    confirmedRegistrations: 2,
    pendingRegistrations: 1,
    cancelledRegistrations: 0,
    newStudents: 2,
    averageFillRate: 40,
  };
  const base: KpiReports = {
    registrations: { summary, byPeriod: [], byCategory: [], byCourse: [] },
  };
  const attendance = {
    summary: {
      sessions: 0,
      attendanceRate: null,
      present: 0,
      late: 0,
      absent: 0,
      excused: 0,
      unmarked: 0,
    },
    byBatch: [],
  };
  const certificates = (completedBatchEnrollments: number, eligibleEnrollments: number) => ({
    summary: {
      issued: 1,
      revoked: 0,
      lookupsByToken: 2,
      lookupsByNumber: 3,
      completedBatchEnrollments,
      eligibleEnrollments,
    },
    byPeriod: [],
    byCourse: [],
  });
  const keys = (reports: KpiReports) => buildKpis(reports, reports, range).map((k) => k.key);

  it("shows only the KPIs whose report was loaded", () => {
    expect(keys(base)).toEqual(["students", "enrollments", "fillRate"]);
    expect(keys({ ...base, certificates: certificates(0, 0) })).not.toContain("completion");
  });

  it("works out completion, and has no rate when no batch ended", () => {
    const kpis = buildKpis(
      { ...base, attendance, certificates: certificates(3, 2) },
      { ...base, attendance, certificates: certificates(0, 0) },
      range,
    );
    const [rate] = kpis.find((k) => k.key === "completion")!.measures;
    expect(rate).toMatchObject({ now: 66.7, before: null });
  });
});
