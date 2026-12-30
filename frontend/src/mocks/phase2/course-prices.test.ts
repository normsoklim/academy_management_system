import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CoursePrice } from "@/lib/api/phase2";

import { seatQuote } from "./course-prices";
import { membershipStore } from "./memberships";
import { callApi, stubStores } from "./test-api";

const price = async (as: "student" | null, code: string) =>
  (await callApi<{ course: CoursePrice }>(as, "GET", `/courses/${code}`)).body.course;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-23T10:00:00+07:00"));
  stubStores();
  const all = await membershipStore.read();
  const active = all.find((m) => m.status === "active")!;
  await membershipStore.write([
    { ...active, id: "mem-000099", email: "student@example.com" },
    ...all,
  ]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("course prices", () => {
  it("gives the member price to an active member and only names it to others", async () => {
    expect(await price(null, "BUS2701-101")).toMatchObject({
      priceCents: 4500,
      memberPriceCents: 4050,
      yourPriceCents: 4500,
      promotion: null,
    });
    expect((await price("student", "BUS2701-101")).yourPriceCents).toBe(4050);
  });

  it("uses the higher discount when a promotion beats the member price", async () => {
    const early = { yourPriceCents: 2000, memberPriceCents: 2250 };
    expect(await price(null, "AI2602-101")).toMatchObject({
      ...early,
      promotion: { name: "January early bird", percentOff: 20, priceCents: 2000 },
    });
    expect(await price("student", "AI2602-101")).toMatchObject(early);
  });

  it("follows the percentage saved in Settings, as the checkout does", async () => {
    const { body } = await callApi<{ settings: object }>("admin", "GET", "/settings");
    const saved = await callApi("admin", "PATCH", "/settings", {
      ...body.settings,
      memberPercent: 25,
    });
    expect(saved.status).toBe(200);
    expect((await price("student", "BUS2701-101")).yourPriceCents).toBe(3375);
    const at = new Date().toISOString();
    const priced = await seatQuote({ code: "BUS2701-101", asMember: true, at });
    expect(priced).toMatchObject({ quote: { totalCents: 3375 } });
  });

  it("lists the prices of the courses on one catalog page", async () => {
    const list = async (query: string) =>
      (await callApi<{ courses: CoursePrice[]; total: number }>(null, "GET", `/courses${query}`))
        .body;
    expect((await list("")).courses).toHaveLength(9);
    const some = await list("?category=TAX&level=intermediate&level=advanced");
    expect(some.courses.every((c) => c.code.startsWith("TAX"))).toBe(true);
    expect((await callApi(null, "GET", "/courses/NOPE")).status).toBe(404);
  });
});
