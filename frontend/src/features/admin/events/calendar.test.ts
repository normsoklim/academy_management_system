import { describe, expect, it } from "vitest";

import type { AdminCourse, AdminEvent } from "@/lib/api/client";

import { buildItems, formatTimeRange, isReady, monthCells, shiftMonth } from "./calendar";

const now = Date.parse("2026-12-22T09:00:00+07:00");
const times = { startsAt: "2027-01-27T12:00:00+07:00", endsAt: "2027-01-27T13:00:00+07:00" };
const event = { id: "evt-2026-00001", slug: "talk", venue: "Hall", ...times } as AdminEvent;
const webinar = (over: Partial<AdminCourse>) =>
  ({
    id: "c",
    code: "LAW2703-101",
    title: "Live webinar: Contract Basics",
    mode: "online_live",
    status: "published",
    venue: "Zoom",
    trainerId: null,
    fee: 25,
    ...times,
    ...over,
  }) as AdminCourse;

describe("buildItems", () => {
  it("keeps live webinars only, and hides draft ones from the site", () => {
    const items = buildItems(
      [],
      [webinar({ status: "draft" }), webinar({ status: "archived" }), webinar({ mode: "hybrid" })],
      [],
      now,
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "Contract Basics",
      status: "draft",
      publicHref: null,
    });
    expect(isReady(items[0])).toBe(false);
  });

  it("does not confirm a trainer it cannot name", () => {
    const [item] = buildItems([], [webinar({ trainerId: "gone" })], [], now);
    expect(item.speaker).toBeNull();
    expect(isReady(item)).toBe(false);
  });

  it("names the trainer and marks events ready", () => {
    const [first, second] = buildItems(
      [event],
      [webinar({ trainerId: "T1" })],
      [{ id: "T1", firstName: "Mr. CHAN", lastName: "Rithy" }],
      now,
    );
    expect(first).toMatchObject({ code: "EVT-2026-00001", status: "open" });
    expect(second.speaker).toBe("Mr. CHAN Rithy");
    expect([first, second].every(isReady)).toBe(true);
  });
});

describe("calendar dates", () => {
  it("starts weeks on Monday and covers whole weeks", () => {
    const cells = monthCells("2027-01");
    expect(cells[0]).toBe("2026-12-28");
    expect(cells.at(-1)).toBe("2027-01-31");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
  });

  it("shows Cambodia time", () => {
    expect(formatTimeRange(times.startsAt, times.endsAt)).toBe("12:00 – 1:00 PM");
    expect(formatTimeRange("2026-12-05T08:30:00+07:00", "2026-12-06T11:30:00+07:00")).toBe(
      "8:30 AM – Sun 6 Dec 2026, 11:30 AM",
    );
  });
});
