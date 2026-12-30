import type { Promotion, PromotionState } from "@/features/admin/promotions/api";
import type { PromoCode } from "@/features/admin/promotions/codes";
import { coversOnline } from "@/features/admin/promotions/schema";
import type { Quote, QuoteDiscount } from "@/lib/api/phase2";

// Mock of the server's one pricing function. Integer US cents throughout.
/** The one rounding rule: half up to the cent. */
export const percentOf = (cents: number, percent: number) =>
  Math.floor((cents * percent + 50) / 100);

export type PricedCourse = {
  code: string;
  title: string;
  category: Promotion["categories"][number];
  startsAt: string;
  priceCents: number;
  memberDiscountEligible?: boolean;
};

export type PriceablePromotion = Omit<Promotion, "state">;

export function promotionState(p: PriceablePromotion, now: Date): PromotionState {
  if (!p.enabled) return "disabled";
  if (now.getTime() < Date.parse(p.startsAt)) return "scheduled";
  return now.getTime() > Date.parse(p.endsAt) ? "ended" : "running";
}

const covers = (p: PriceablePromotion, course: PricedCourse) =>
  p.courseCodes.includes(course.code) || p.categories.includes(course.category);

export function priceQuote({
  course,
  attendeeCount,
  freeCourseCode,
  asMember,
  memberPercent = 10,
  at,
  promotions,
  catalog,
  stacking = false,
}: {
  course: PricedCourse;
  attendeeCount: number;
  freeCourseCode?: string;
  asMember: boolean;
  memberPercent?: number;
  at: string;
  promotions: PriceablePromotion[];
  catalog: PricedCourse[];
  stacking?: boolean;
}): Quote | "quote_required" {
  if (attendeeCount >= 20) return "quote_required";
  const subtotal = course.priceCents * attendeeCount;

  const memberEligible = course.memberDiscountEligible ?? true;
  const memberOk = asMember && memberEligible;
  // The benefit covers the member's own seat only.
  const discounts: QuoteDiscount[] = [
    {
      source: "member",
      promotionId: null,
      name: "Member benefit",
      percentOff: memberPercent,
      amountCents: memberOk ? percentOf(course.priceCents, memberPercent) : 0,
      applied: false,
      reason: !asMember ? "not_member" : memberEligible ? null : "course_not_eligible",
    },
  ];

  const free = new Map<string, PricedCourse>();
  for (const p of promotions) {
    if (!p.enabled || !covers(p, course)) continue;
    // A group cannot pick free courses, so the offer is not shown to it.
    if (p.type === "buy_one_get_one" && attendeeCount > 1) continue;
    let percentOff = p.percentOff;
    let amountCents = 0;
    let reason: QuoteDiscount["reason"] = null;
    const time = Date.parse(at);
    if (time < Date.parse(p.startsAt) || time > Date.parse(p.endsAt)) reason = "outside_period";
    else if (p.maxUses !== null && p.usedCount >= p.maxUses) reason = "limit_reached";
    else if (p.type === "buy_one_get_one") {
      const pickable = catalog.filter(
        (c) =>
          c.code !== course.code &&
          p.freeCourseCodes.includes(c.code) &&
          c.priceCents <= course.priceCents,
      );
      pickable.forEach((c) => free.set(c.code, c));
      const chosen = pickable.find((c) => c.code === freeCourseCode);
      if (!freeCourseCode) reason = "free_course_not_chosen";
      else if (!chosen) reason = "free_course_not_eligible";
      else amountCents = chosen.priceCents;
    } else {
      if (p.type === "group") {
        const tier = p.tiers?.find(
          (t) => attendeeCount >= t.minAttendees && attendeeCount <= t.maxAttendees,
        );
        percentOff = tier?.percentOff ?? null;
        if (!tier) reason = "too_few_attendees";
      }
      if (!reason) amountCents = percentOf(subtotal, percentOff ?? 0);
    }
    discounts.push({
      source: p.type,
      promotionId: p.id,
      name: p.name,
      percentOff,
      amountCents,
      applied: false,
      reason,
    });
  }

  // Highest only. On a tie the earlier one wins, so the member benefit never uses up a promotion.
  // Stacking (proposed rule, D17): every eligible one, largest first, each on the price that is left.
  const eligible = discounts
    .filter((d) => !d.reason && d.amountCents > 0)
    .sort((a, b) => b.amountCents - a.amountCents);
  let off = 0;
  let gift: PricedCourse | undefined;
  for (const d of stacking ? eligible : eligible.slice(0, 1)) {
    if (d.source === "buy_one_get_one") {
      if (gift) continue;
      gift = free.get(freeCourseCode!);
    } else {
      const left = subtotal - off;
      // The benefit covers one seat, at what that seat now costs.
      const amount =
        d.source === "member"
          ? percentOf(Math.round(left / attendeeCount), memberPercent)
          : percentOf(left, d.percentOff!);
      if (!amount) continue;
      d.amountCents = amount;
      off += amount;
    }
    d.applied = true;
  }
  for (const d of discounts) if (!d.applied) d.reason ??= "lower_than_applied";

  const lines: Quote["lines"] = [
    {
      courseCode: course.code,
      title: course.title,
      quantity: attendeeCount,
      unitPriceCents: course.priceCents,
      discountCents: off,
      totalCents: subtotal - off,
    },
  ];
  if (gift) {
    lines.push({
      courseCode: gift.code,
      title: gift.title,
      quantity: attendeeCount,
      unitPriceCents: gift.priceCents,
      discountCents: gift.priceCents * attendeeCount,
      totalCents: 0,
    });
  }
  const sum = (key: "discountCents" | "totalCents") => lines.reduce((a, l) => a + l[key], 0);

  return {
    kind: attendeeCount > 1 ? "group" : "enrollment",
    currency: "USD",
    lines,
    subtotalCents: sum("totalCents") + sum("discountCents"),
    discountCents: sum("discountCents"),
    totalCents: sum("totalCents"),
    isMember: asMember,
    discounts,
    freeCourses: [...free.values()].map((c) => ({
      code: c.code,
      title: c.title,
      startsAt: c.startsAt,
      priceCents: c.priceCents,
    })),
  };
}

/**
 * An online course: one person, and only the types that may cover it. Filtered first, so that no
 * free course or group price can come into the quote.
 */
export function priceOnline({
  course,
  promotions,
  ...rest
}: {
  course: Omit<PricedCourse, "startsAt">;
  asMember: boolean;
  memberPercent: number;
  stacking: boolean;
  at: string;
  promotions: PriceablePromotion[];
}): Quote {
  const quote = priceQuote({
    ...rest,
    course: { ...course, startsAt: "" },
    attendeeCount: 1,
    catalog: [],
    promotions: promotions.filter((p) => coversOnline(p.type)),
  }) as Quote; // "quote_required" starts at 20 attendees.
  return { ...quote, kind: "online_course" };
}

/**
 * A discount code on a priced online course. It never combines: it counts only when it takes off
 * more than all other discounts together. Null when it does not.
 */
export function withCode(
  quote: Quote,
  { code, percentOff, amountOffCents }: Pick<PromoCode, "code" | "percentOff" | "amountOffCents">,
): Quote | null {
  const price = quote.subtotalCents;
  const amountCents = Math.min(price, amountOffCents ?? percentOf(price, percentOff!));
  if (amountCents <= quote.discountCents) return null;
  const totalCents = price - amountCents;
  return {
    ...quote,
    // An online course is one line.
    lines: [{ ...quote.lines[0]!, discountCents: amountCents, totalCents }],
    discountCents: amountCents,
    totalCents,
    discounts: [
      ...quote.discounts.map((d) =>
        d.applied ? { ...d, applied: false, reason: "lower_than_applied" as const } : d,
      ),
      {
        source: "code",
        promotionId: code,
        name: code,
        percentOff,
        amountCents,
        applied: true,
        reason: null,
      },
    ],
  };
}
