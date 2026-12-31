import { describe, expect, it } from "vitest";

import { noContent } from "@/features/catalog/content";
import type { AdminCourse } from "@/lib/api/client";

import { batchRequest, nextStartDate, toCatalog } from "./catalog";

const now = Date.parse("2026-12-22T00:00:00Z");
const run = (over: Partial<AdminCourse>): AdminCourse => ({
  id: "crs-2026-00001",
  code: "AI2701-101",
  title: "Practical AI",
  category: "AI",
  level: "preliminary",
  part: 1,
  mode: "in_person",
  durationKind: "short",
  durationLabel: "2 days",
  startsAt: "2027-01-16T08:00:00+07:00",
  endsAt: "2027-01-17T17:00:00+07:00",
  deadline: "2027-01-13T17:00:00+07:00",
  capacity: 20,
  trainerId: "TRN-2026-00001",
  venue: "Example Hall",
  fee: 40,
  language: "km",
  audience: ["sme"],
  certificate: true,
  summary: "Example.",
  status: "published",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
  ...noContent,
  ...over,
});

describe("toCatalog", () => {
  it("groups runs of one course under its latest live batch", () => {
    const later = run({ id: "b", code: "AI2702-101", startsAt: "2027-03-01T08:00:00+07:00" });
    const archived = run({ id: "c", status: "archived", startsAt: "2027-09-01T08:00:00+07:00" });
    const other = run({ id: "d", level: "advanced", part: null });
    const rows = toCatalog([run({}), later, archived, other], null, now);
    expect(rows.map((r) => [r.id, r.batches.length])).toEqual([
      ["b", 3],
      ["d", 1],
    ]);
  });

  it("is open while any batch has seats, then full, closed, draft", () => {
    const full = run({ capacity: 5 });
    const open = run({ id: "b", code: "AI2702-101" });
    const seats = { "AI2701-101": 5 };
    const state = (...runs: AdminCourse[]) => toCatalog(runs, seats, now)[0].state;
    expect(state(full, open)).toBe("open");
    expect(state(full)).toBe("full");
    expect(state(run({ code: "X", deadline: "2026-12-01T17:00:00+07:00" }))).toBe("closed");
    expect(state(run({ status: "draft" }))).toBe("draft");
  });
});

describe("new batch", () => {
  it("moves every date by the same number of days and drops server fields", () => {
    const body = batchRequest(run({}), {
      course: "",
      startDate: "2027-02-20",
      capacity: 24,
      trainerId: "",
    });
    expect(body).toMatchObject({
      startsAt: "2027-02-20T01:00:00.000Z",
      endsAt: "2027-02-21T10:00:00.000Z",
      deadline: "2027-02-17T10:00:00.000Z",
      capacity: 24,
      trainerId: null,
      title: "Practical AI",
    });
    expect(body).not.toHaveProperty("id");
    expect(body).not.toHaveProperty("code");
    expect(body).not.toHaveProperty("status");
  });

  it("copies the course page text", () => {
    const text = {
      objectives: [{ title: "Point", text: "Detail." }],
      skills: ["Prompting"],
      outline: [{ title: "Module", text: "About it.", topics: ["Topic"] }],
      agenda: [{ time: "09:00", title: "Welcome", text: "Start." }],
    };
    const form = { course: "", startDate: "2027-02-20", capacity: 24, trainerId: "" };
    expect(batchRequest(run(text), form)).toMatchObject(text);
  });

  it("suggests the same weekday four weeks on, never in the past", () => {
    expect(nextStartDate(run({}), now)).toBe("2027-02-13");
    expect(nextStartDate(run({ startsAt: "2025-01-01T08:00:00+07:00" }), now)).toBe("2027-01-19");
  });
});
