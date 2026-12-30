import { describe, expect, it } from "vitest";

import { DEFAULT_TIERS } from "@/features/admin/promotions/schema";
import type { Quote } from "@/lib/api/phase2";

import {
  percentOf,
  priceQuote,
  type PriceablePromotion,
  type PricedCourse,
} from "./promotions-pricing";

const course: PricedCourse = {
  code: "AI2601-101",
  title: "AI",
  category: "AI",
  startsAt: "2027-02-01T08:00:00+07:00",
  priceCents: 4000,
};
const cheap = { ...course, code: "HR2701-101", category: "HR" as const, priceCents: 4000 };
const dear = { ...course, code: "LAW2701-101", category: "LAW" as const, priceCents: 4001 };

const promo = (type: PriceablePromotion["type"], extra: Partial<PriceablePromotion> = {}) => ({
  id: type,
  type,
  name: type,
  percentOff: type === "early_bird" ? 20 : type === "fifty_off" ? 50 : null,
  tiers: type === "group" ? DEFAULT_TIERS : null,
  startsAt: "2026-12-01T00:00:00+07:00",
  endsAt: "2026-12-31T23:59:00+07:00",
  courseCodes: [],
  categories: ["AI" as const],
  freeCourseCodes: type === "buy_one_get_one" ? [cheap.code, dear.code] : [],
  maxUses: null,
  enabled: true,
  usedCount: 0,
  createdAt: "",
  updatedAt: "",
  ...extra,
});

function quote(
  promotions: PriceablePromotion[],
  extra: Partial<Parameters<typeof priceQuote>[0]> = {},
) {
  return priceQuote({
    course,
    attendeeCount: 1,
    asMember: false,
    at: "2026-12-22T10:00:00+07:00",
    promotions,
    catalog: [course, cheap, dear],
    ...extra,
  }) as Quote;
}
const reasons = (q: Quote) => q.discounts.map((d) => [d.source, d.applied, d.reason]);

describe("priceQuote", () => {
  it("rounds half up to the cent", () => {
    expect(percentOf(3333, 5)).toBe(167);
    expect(percentOf(3330, 5)).toBe(167);
    expect(percentOf(3329, 5)).toBe(166);
  });

  it("applies a single discount: member, early bird, 50%", () => {
    expect(quote([], { asMember: true }).totalCents).toBe(3600);
    expect(quote([promo("early_bird")]).totalCents).toBe(3200);
    expect(quote([promo("fifty_off")]).totalCents).toBe(2000);
  });

  it("takes only the highest of member and early bird", () => {
    const q = quote([promo("early_bird")], { asMember: true });
    expect(q.totalCents).toBe(3200);
    expect(reasons(q)).toEqual([
      ["member", false, "lower_than_applied"],
      ["early_bird", true, null],
    ]);
  });

  it.each([
    [2, 5],
    [4, 5],
    [5, 10],
    [9, 10],
    [10, 15],
    [19, 15],
  ])("group of %i gets %i%%", (attendeeCount, percent) => {
    const q = quote([promo("group")], { attendeeCount });
    expect(q.totalCents).toBe((4000 * attendeeCount * (100 - percent)) / 100);
  });

  it("asks for a quote from 20 and gives nothing to one person", () => {
    expect(quote([promo("group")], { attendeeCount: 20 })).toBe("quote_required");
    expect(reasons(quote([promo("group")]))[1]).toEqual(["group", false, "too_few_attendees"]);
  });

  it("ignores an expired or used up promotion", () => {
    const expired = quote([promo("early_bird", { endsAt: "2026-12-21T00:00:00+07:00" })]);
    expect([expired.totalCents, expired.discounts[1].reason]).toEqual([4000, "outside_period"]);
    const used = quote([promo("early_bird", { maxUses: 3, usedCount: 3 })]);
    expect([used.totalCents, used.discounts[1].reason]).toEqual([4000, "limit_reached"]);
  });

  it("leaves an ineligible course at full price", () => {
    const q = quote([promo("early_bird", { categories: ["TAX"] })], {
      asMember: true,
      course: { ...course, memberDiscountEligible: false },
    });
    expect(q.totalCents).toBe(4000);
    expect(reasons(q)).toEqual([["member", false, "course_not_eligible"]]);
  });

  it("gives a free course only up to the value of the paid one", () => {
    const bogo = [promo("buy_one_get_one")];
    const q = quote(bogo, { freeCourseCode: cheap.code });
    expect(q.lines.map((l) => l.totalCents)).toEqual([4000, 0]);
    expect([q.subtotalCents, q.discountCents, q.totalCents]).toEqual([8000, 4000, 4000]);
    expect(q.freeCourses.map((c) => c.code)).toEqual([cheap.code]);
    const over = quote(bogo, { freeCourseCode: dear.code });
    expect(over.lines).toHaveLength(1);
    expect(over.discounts[1].reason).toBe("free_course_not_eligible");
    expect(quote(bogo).discounts[1].reason).toBe("free_course_not_chosen");
  });
});
