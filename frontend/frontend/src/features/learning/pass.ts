import type { Library, LibraryCourse } from "./api";

/** What the learning pass page may say about courses and prices. Every amount comes from the API. */
export function passFacts({ courses, pass, passOffer }: Library) {
  // An unpublished course is listed only for a student who still has it: nobody can get it now.
  const published = courses.filter((c) => c.published);
  const buyable = published.filter((c) => c.locked !== "revoked");
  const cheapest = buyable.reduce<LibraryCourse | null>(
    (low, c) => (low && low.yourPriceCents <= c.yourPriceCents ? low : c),
    null,
  );
  const periods = new Set(buyable.map((c) => `${c.accessPeriod.count} ${c.accessPeriod.unit}`));
  return {
    inPass: published.filter((c) => c.passEligible),
    alone: published.filter((c) => !c.passEligible),
    cheapest,
    /** Null when the courses differ. */
    period: periods.size === 1 ? buyable[0]!.accessPeriod : null,
    /** For someone with a pass this is the renewal, never what a new buyer pays. */
    priceCents: pass ? pass.renewalPriceCents : (passOffer?.priceCents ?? null),
    /** Null when there is no pass to talk about. */
    count: (pass ?? passOffer)?.courseCount ?? null,
    ended: !pass && courses.some((c) => c.locked === "pass_ended"),
  };
}
