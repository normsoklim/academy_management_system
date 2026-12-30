import { expect, it } from "vitest";

import type { LearningPass, Library, LibraryCourse } from "./api";
import { passFacts } from "./pass";

const course = (code: string, extra: Partial<LibraryCourse> = {}) =>
  ({
    code,
    published: true,
    passEligible: true,
    locked: null,
    access: [],
    priceCents: 2000,
    yourPriceCents: 2000,
    accessPeriod: { count: 6, unit: "month" },
    ...extra,
  }) as LibraryCourse;
const passOffer = { priceCents: 1200, courseCount: 4 };
const pass: LearningPass = {
  status: "grace",
  currentPeriodEnd: "2026-12-24T09:00:00+07:00",
  graceUntil: "2026-12-27T09:00:00+07:00",
  courseCount: 3,
  renewalPriceCents: 1000,
};
const facts = (extra: Partial<Library>) =>
  passFacts({ courses: [course("A")], pass: null, passOffer, ...extra });

it("takes price and count from the offer without a pass, and from the pass with one", () => {
  expect(facts({})).toMatchObject({ priceCents: 1200, count: 4 });
  expect(facts({ pass })).toMatchObject({ priceCents: 1000, count: 3 });
  expect(facts({ pass: { ...pass, renewalPriceCents: null } }).priceCents).toBeNull();
  expect(facts({ passOffer: null })).toMatchObject({ priceCents: null, count: null });
});

it("leaves unpublished courses out, and revoked ones out of the lowest price", () => {
  const { inPass, alone, cheapest } = facts({
    courses: [
      course("GONE", { published: false, yourPriceCents: 100 }),
      course("REVOKED", { locked: "revoked", passEligible: false, yourPriceCents: 200 }),
      course("A"),
      course("B", { passEligible: false, yourPriceCents: 1500 }),
    ],
  });
  expect(inPass.map((c) => c.code)).toEqual(["A"]);
  expect(alone.map((c) => c.code)).toEqual(["REVOKED", "B"]);
  expect(cheapest?.code).toBe("B");
});

it("names an access period only when every course has the same one", () => {
  const other = course("B", { accessPeriod: { count: 90, unit: "day" } });
  expect(facts({}).period).toEqual({ count: 6, unit: "month" });
  expect(facts({ courses: [course("A"), other] }).period).toBeNull();
  expect(facts({ courses: [] })).toMatchObject({ period: null, cheapest: null });
});

it("knows a pass that ended", () => {
  const courses = [course("A", { locked: "pass_ended" })];
  expect(facts({ courses }).ended).toBe(true);
  expect(facts({ courses, pass }).ended).toBe(false);
});
