import { describe, expect, it } from "vitest";

import { DEFAULT_TIERS } from "@/features/admin/promotions/schema";
import type { DiscountSource } from "@/lib/api/phase2";

import {
  priceOnline,
  priceQuote,
  type PriceablePromotion,
  type PricedCourse,
} from "./promotions-pricing";

// P2.4-09: every discount rule on one $40 course.
type Kind = "early" | "half" | "group" | "bogo" | "expired" | "usedUp" | "otherCourse";
type Row = {
  name: string;
  promos?: Kind[];
  seats?: number;
  member?: boolean;
  stacking?: boolean;
  /** Null when 20 or more seats need a quote. */
  total: number | null;
  applied?: DiscountSource[];
};

const MATRIX: Row[] = [
  { name: "member only", member: true, total: 3600, applied: ["member"] },
  { name: "early bird 20% only", promos: ["early"], total: 3200, applied: ["early_bird"] },
  { name: "50% only", promos: ["half"], total: 2000, applied: ["fifty_off"] },
  { name: "group of 2", promos: ["group"], seats: 2, total: 7600, applied: ["group"] },
  { name: "group of 4", promos: ["group"], seats: 4, total: 15200, applied: ["group"] },
  { name: "group of 5", promos: ["group"], seats: 5, total: 18000, applied: ["group"] },
  { name: "group of 9", promos: ["group"], seats: 9, total: 32400, applied: ["group"] },
  { name: "group of 10", promos: ["group"], seats: 10, total: 34000, applied: ["group"] },
  { name: "group of 19", promos: ["group"], seats: 19, total: 64600, applied: ["group"] },
  { name: "group of 20 needs a quote", promos: ["group"], seats: 20, total: null },
  {
    name: "member and early bird: the highest wins",
    promos: ["early"],
    member: true,
    total: 3200,
    applied: ["early_bird"],
  },
  {
    name: "member and 50%",
    promos: ["half"],
    member: true,
    total: 2000,
    applied: ["fifty_off"],
  },
  {
    name: "member and group of 2: a tie, so the member benefit on one seat wins",
    promos: ["group"],
    seats: 2,
    member: true,
    total: 7600,
    applied: ["member"],
  },
  {
    name: "group and early bird",
    promos: ["group", "early"],
    seats: 5,
    total: 16000,
    applied: ["early_bird"],
  },
  {
    name: "stacked: member and early bird",
    promos: ["early"],
    member: true,
    stacking: true,
    total: 2880,
    applied: ["member", "early_bird"],
  },
  {
    name: "stacked: member, 50% and early bird",
    promos: ["early", "half"],
    member: true,
    stacking: true,
    total: 1440,
    applied: ["member", "early_bird", "fifty_off"],
  },
  {
    // 8000 less 400 (one member seat of 4000), then 5% of the 7600 left.
    name: "stacked: member and group, member covers one seat",
    promos: ["group"],
    seats: 2,
    member: true,
    stacking: true,
    total: 7220,
    applied: ["member", "group"],
  },
  { name: "expired promotion", promos: ["expired"], total: 4000 },
  { name: "ineligible course", promos: ["otherCourse"], total: 4000 },
  { name: "used up promotion", promos: ["usedUp"], total: 4000 },
  { name: "buy 1 get 1 is not for groups", promos: ["bogo"], seats: 2, total: 8000 },
  { name: "buy 1 get 1, guest", promos: ["bogo"], total: 4000, applied: ["buy_one_get_one"] },
  {
    name: "buy 1 get 1, member",
    promos: ["bogo"],
    member: true,
    total: 4000,
    applied: ["buy_one_get_one"],
  },
  {
    name: "stacked: buy 1 get 1, guest",
    promos: ["bogo"],
    stacking: true,
    total: 4000,
    applied: ["buy_one_get_one"],
  },
  {
    name: "stacked: buy 1 get 1, member pays less for the paid line",
    promos: ["bogo"],
    member: true,
    stacking: true,
    total: 3600,
    applied: ["member", "buy_one_get_one"],
  },
];

const course: PricedCourse = {
  code: "AI2601-101",
  title: "AI",
  category: "AI",
  startsAt: "2027-02-01T08:00:00+07:00",
  priceCents: 4000,
};
const gift: PricedCourse = { ...course, code: "HR2701-101", category: "HR", priceCents: 3000 };

const base = {
  tiers: null,
  percentOff: null,
  startsAt: "2026-12-01T00:00:00+07:00",
  endsAt: "2026-12-31T23:59:00+07:00",
  courseCodes: [],
  categories: ["AI" as const],
  freeCourseCodes: [],
  maxUses: null,
  enabled: true,
  usedCount: 0,
  createdAt: "",
  updatedAt: "",
};
const early = { ...base, type: "early_bird" as const, percentOff: 20 };
const PROMOS: Record<Kind, Omit<PriceablePromotion, "id" | "name">> = {
  early,
  half: { ...base, type: "fifty_off", percentOff: 50 },
  group: { ...base, type: "group", tiers: DEFAULT_TIERS },
  bogo: { ...base, type: "buy_one_get_one", freeCourseCodes: [gift.code] },
  expired: { ...early, endsAt: "2026-12-21T00:00:00+07:00" },
  usedUp: { ...early, maxUses: 3, usedCount: 3 },
  otherCourse: { ...early, categories: ["TAX"] },
};

describe("discount matrix", () => {
  it.each(MATRIX)("$name", (row) => {
    const quote = priceQuote({
      course,
      catalog: [course, gift],
      attendeeCount: row.seats ?? 1,
      asMember: row.member ?? false,
      stacking: row.stacking,
      freeCourseCode: gift.code,
      at: "2026-12-23T10:00:00+07:00",
      promotions: (row.promos ?? []).map((kind) => ({ ...PROMOS[kind], id: kind, name: kind })),
    });
    if (row.total === null) return expect(quote).toBe("quote_required");
    if (quote === "quote_required") throw new Error("expected a price");
    const applied = quote.discounts.filter((d) => d.applied);
    expect(quote.totalCents).toBe(row.total);
    expect(applied.map((d) => d.source).sort()).toEqual([...(row.applied ?? [])].sort());
    expect(applied.reduce((sum, d) => sum + d.amountCents, 0)).toBe(quote.discountCents);
    expect(quote.discounts.every((d) => d.applied || d.reason)).toBe(true);
  });
});

// An online course: one person, and group and Buy 1 Get 1 never cover it (D17, D35).
const ONLINE: { kinds: Kind[]; member?: boolean; stacking?: boolean; total: number }[] = [
  { kinds: [], total: 4000 },
  { kinds: [], member: true, total: 3600 },
  { kinds: ["early"], member: true, total: 3200 },
  { kinds: ["early", "half"], member: true, total: 2000 },
  { kinds: ["early"], member: true, stacking: true, total: 2880 },
  { kinds: ["group", "bogo"], total: 4000 },
  { kinds: ["expired", "usedUp", "otherCourse"], total: 4000 },
];

it.each(ONLINE)("online $kinds member $member stacking $stacking", (row) => {
  const quote = priceOnline({
    course,
    asMember: row.member ?? false,
    memberPercent: 10,
    stacking: row.stacking ?? false,
    at: "2026-12-23T10:00:00+07:00",
    promotions: row.kinds.map((kind) => ({ ...PROMOS[kind], id: kind, name: kind })),
  });
  expect(quote).toMatchObject({ kind: "online_course", totalCents: row.total, freeCourses: [] });
  expect(quote.lines).toHaveLength(1);
});
