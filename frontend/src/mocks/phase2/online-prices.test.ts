import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { Promotion } from "@/features/admin/promotions/api";
import type { CheckoutOrder } from "@/features/checkout/api";
import type { Library, OnlineCourse } from "@/features/learning/api";
import type { CoursePrice, Quote } from "@/lib/api/phase2";

import { paymentsStore } from "./checkout-store";
import { callApi, stubStores } from "./test-api";

// The public catalog lists online courses only with the LMS on.
vi.mock("@/lib/features", async (load) => {
  const { features } = await load<typeof import("@/lib/features")>();
  return { features: { ...features, lms: true } };
});

const TAX = "TAX2601-101"; // 2200, and no running seed promotion.
const MINE = `/me/online-courses/${TAX}`;
const DAY = 86_400_000;
// nhem.dalin is a member; empty and nopasssale are not.
const MEMBER = "nhem.dalin";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T10:00:00+07:00") });
  stubStores();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const cookie = (name: string) => ({
  cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
});
const as = <T>(name: string, method: string, path: string, body?: unknown) =>
  callApi<T>("student", method, path, body, cookie(name));
const promote = async (extra: Record<string, unknown> = {}) => {
  const { status, body } = await callApi<{ promotion: Promotion }>(
    "admin",
    "POST",
    "/admin/promotions",
    {
      type: "early_bird",
      name: "Online offer",
      percentOff: 20,
      tiers: null,
      startsAt: "2026-12-01T00:00",
      endsAt: "2027-03-01T00:00",
      courseCodes: [TAX],
      categories: [],
      freeCourseCodes: [],
      maxUses: null,
      enabled: true,
      ...extra,
    },
  );
  expect(status).toBe(201);
  return body.promotion;
};
const used = async (id: string) =>
  (await callApi<{ promotion: Promotion }>("admin", "GET", `/admin/promotions/${id}`)).body
    .promotion.usedCount;
const settings = async (body: unknown) =>
  expect((await callApi("admin", "PATCH", "/admin/settings", body)).status).toBe(200);
const page = async (name: string) => (await as<OnlineCourse>(name, "GET", MINE)).body;
const card = async (name: string) =>
  (await as<Library>(name, "GET", "/me/online-courses")).body.courses.find((c) => c.code === TAX)!;
const listed = async (name: string | null) => {
  const { body } = await callApi<{ courses: CoursePrice[] }>(
    name ? "student" : null,
    "GET",
    "/courses?format=online_video",
    undefined,
    name ? cookie(name) : undefined,
  );
  return body.courses.find((c) => c.code === TAX)!;
};
const order = async (name: string) =>
  (await as<{ payToken: string | null }>(name, "POST", `${MINE}/order`)).body.payToken;
const quoteOf = async (payToken: string) =>
  (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/${payToken}`)).body.order.quote;

/** The one price of the page, the library, the catalog and a new order. */
async function everywhere(name: string) {
  const shown = await page(name);
  const quote = await quoteOf((await order(name))!);
  for (const other of [await card(name), await listed(name)])
    expect(other.yourPriceCents).toBe(shown.yourPriceCents);
  expect(quote.totalCents).toBe(shown.yourPriceCents);
  return { shown, quote };
}
const applied = (quote: Quote) => quote.discounts.filter((d) => d.applied).map((d) => d.source);

it.each([
  { percent: 5, type: "early_bird", member: 1980, visitor: 2090 },
  { percent: 20, type: "early_bird", member: 1760, visitor: 1760 },
  { percent: null, type: "fifty_off", member: 1100, visitor: 1100 },
])("takes the highest of member and $type $percent", async (row) => {
  await promote({ type: row.type, percentOff: row.percent });
  const promotion = { type: row.type, priceCents: row.visitor };
  const mine = await everywhere(MEMBER);
  expect(mine.shown).toMatchObject({ yourPriceCents: row.member, promotion });
  expect((await everywhere("empty")).shown).toMatchObject({
    yourPriceCents: row.visitor,
    promotion,
  });
  expect(await listed(null)).toMatchObject({ yourPriceCents: row.visitor, promotion });
  expect(mine.quote).toMatchObject({ kind: "online_course", freeCourses: [] });
  expect(mine.quote.lines).toHaveLength(1);
});

it("stacks on the price that is left when the setting is on", async () => {
  await settings({ discountStacking: true });
  await promote();
  const { shown, quote } = await everywhere(MEMBER);
  expect(shown.yourPriceCents).toBe(1584);
  expect(applied(quote).sort()).toEqual(["early_bird", "member"]);
});

it.each([
  { startsAt: "2026-11-01T00:00", endsAt: "2026-12-01T00:00" },
  { startsAt: "2027-01-01T00:00" },
  { enabled: false },
])("ignores a promotion that is not running: %o", async (extra) => {
  await promote(extra);
  expect((await everywhere("empty")).shown).toMatchObject({
    yourPriceCents: 2200,
    promotion: null,
  });
});

it("covers a course by its category", async () => {
  await promote({ courseCodes: [], categories: ["TAX"] });
  expect((await everywhere("empty")).shown.yourPriceCents).toBe(1760);
});

it("never gives a group price or a free course, and never discounts the pass", async () => {
  const all = { courseCodes: [], categories: ["TAX"] };
  await promote({
    ...all,
    type: "buy_one_get_one",
    percentOff: null,
    freeCourseCodes: ["IT2701-101"],
  });
  await promote({
    ...all,
    type: "group",
    percentOff: null,
    tiers: [{ minAttendees: 2, maxAttendees: 19, percentOff: 50 }],
  });
  const { shown, quote } = await everywhere("empty");
  expect(shown).toMatchObject({ yourPriceCents: 2200, promotion: null });
  expect(quote.freeCourses).toEqual([]);
  await promote({ ...all, type: "fifty_off" });
  const pass = await as<{ payToken: string }>("empty", "POST", "/me/learning-pass/order");
  expect(await quoteOf(pass.body.payToken)).toMatchObject({ discountCents: 0, totalCents: 1200 });
});

it("keeps the last use for the student who holds it, until the order expires", async () => {
  const { id } = await promote({ maxUses: 1 });
  const token = await order("empty");
  for (const mine of [await page("empty"), await card("empty"), await listed("empty")])
    expect(mine.yourPriceCents).toBe(1760);
  expect(await order("empty")).toBe(token);
  expect((await page("nopasssale")).yourPriceCents).toBe(2200);
  expect((await listed(null)).yourPriceCents).toBe(2200);
  expect(await used(id)).toBe(1);
  vi.setSystemTime(Date.now() + 2 * DAY + 1000);
  expect((await listed(null)).yourPriceCents).toBe(1760);
  expect((await everywhere("nopasssale")).shown.yourPriceCents).toBe(1760);
});

it("settles the expired order of another student before it makes an order", async () => {
  await promote({ maxUses: 1 });
  await order("empty");
  vi.setSystemTime(Date.now() + 2 * DAY + 1000);
  expect((await quoteOf((await order("nopasssale"))!)).totalCents).toBe(1760);
});

it("counts an order that cost nothing", async () => {
  await settings({ memberPercent: 99, discountStacking: true });
  const { id } = await promote({ percentOff: 99, maxUses: 1 });
  expect(await order(MEMBER)).toBeNull();
  expect(await used(id)).toBe(1);
  expect((await page("empty")).yourPriceCents).toBe(2200);
});

it("replaces an unpaid order when another promotion took over at the same percent", async () => {
  const first = await promote({ name: "First" });
  const token = await order("empty");
  await callApi("admin", "DELETE", `/admin/promotions/${first.id}`);
  const second = await promote({ name: "Second" });
  const next = await order("empty");
  expect(next).not.toBe(token);
  expect((await quoteOf(next!)).totalCents).toBe(1760);
  expect(await used(second.id)).toBe(1);
});

it("gives today's price once a payment ran out, but never during a payment", async () => {
  const token = (await order("empty"))!;
  const pay = () => callApi(null, "POST", "/payments", { payToken: token, method: "khqr" });
  expect((await pay()).status).toBe(201);
  await promote();
  expect(await order("empty")).toBe(token);
  const { payment } = (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/${token}`)).body
    .order;
  // The mock bank pays by itself after a while, so the QR code is made to run out here.
  await paymentsStore.write(
    (await paymentsStore.read()).map((p) =>
      p.id === payment!.id ? { ...p, status: "expired" as const } : p,
    ),
  );
  const next = (await order("empty"))!;
  expect(next).not.toBe(token);
  expect((await quoteOf(next)).totalCents).toBe((await page("empty")).yourPriceCents);
  expect((await quoteOf(next)).totalCents).toBe(1760);
});
