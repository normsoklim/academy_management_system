import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Promotion } from "@/features/promotions/api";
import { promotionSchema } from "@/features/promotions/schema";
import type { Quote } from "@/lib/api/phase2";

import { readCourses, writeCourses } from "../courses-store";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

const BASE = "/promotions";
const input = {
  type: "early_bird",
  name: "Test",
  percentOff: 30,
  tiers: null,
  startsAt: "2026-01-01T00:00",
  endsAt: "2099-01-01T00:00",
  courseCodes: ["AI2601-101"],
  categories: [],
  freeCourseCodes: [],
  maxUses: null,
  enabled: true,
};
type One = { promotion: Promotion };
type List = { promotions: Promotion[] };

beforeEach(() => stubStores());
afterEach(() => vi.unstubAllGlobals());

describe("promotions mock", () => {
  it("is for the Administrator only", async () => {
    for (const as of [null, "student", "trainer", "coordinator", "finance"] as const) {
      const status = as === null ? 401 : 403;
      for (const [method, path] of [
        ["GET", BASE],
        ["GET", `${BASE}/prm-001`],
        ["POST", BASE],
        ["PATCH", `${BASE}/prm-001`],
        ["DELETE", `${BASE}/prm-001`],
        ["POST", `${BASE}/simulate`],
      ])
        expect((await callApi(as, method, path, method === "GET" ? undefined : input)).status).toBe(
          status,
        );
    }
    expect((await callApi("admin", "GET", BASE)).status).toBe(200);
  });

  it("creates, prices, pauses and deletes, with an audit entry for each write", async () => {
    const created = await callApi<One>("admin", "POST", BASE, input);
    expect(created.status).toBe(201);
    const { id } = created.body.promotion;
    const simulate = () =>
      callApi<{ quote: Quote }>("admin", "POST", `${BASE}/simulate`, {
        courseCode: "AI2601-101",
        attendeeCount: 1,
        asMember: true,
        at: "2026-12-22T10:00",
      });
    expect((await simulate()).body.quote.totalCents).toBe(1750);

    const paused = promotionSchema.parse({ ...created.body.promotion, enabled: false });
    const patched = await callApi<One>("admin", "PATCH", `${BASE}/${id}`, paused);
    expect(patched.body.promotion.state).toBe("disabled");
    expect((await simulate()).body.quote.totalCents).toBe(2000);

    expect((await callApi("admin", "DELETE", `${BASE}/${id}`)).status).toBe(200);
    expect((await callApi("admin", "GET", `${BASE}/${id}`)).body).toEqual({
      code: "promotion_not_found",
    });
    const list = await callApi<List>("admin", "GET", BASE);
    expect(list.body.promotions.map((p) => p.id)).not.toContain(id);
    expect((await auditStore.read()).slice(0, 3).map((e) => e.action)).toEqual([
      "promotion.deleted",
      "promotion.updated",
      "promotion.created",
    ]);
  });

  it("knows every course in the staff list, not only the public catalog", async () => {
    const courseCode = "AI2703-201";
    const created = await callApi("admin", "POST", BASE, { ...input, courseCodes: [courseCode] });
    expect(created.status).toBe(201);
    const priced = await callApi("admin", "POST", `${BASE}/simulate`, {
      courseCode,
      attendeeCount: 1,
      asMember: false,
      at: "2026-12-22T10:00",
    });
    expect(priced.status).toBe(200);
  });

  it("can still pause a promotion that names a deleted course", async () => {
    await writeCourses(
      (await readCourses()).map((c) => (c.code === "IT2701-101" ? { ...c, deleted: true } : c)),
    );
    const { body } = await callApi<One>("admin", "GET", `${BASE}/prm-006`);
    const paused = promotionSchema.parse({ ...body.promotion, enabled: false });
    expect((await callApi("admin", "PATCH", `${BASE}/prm-006`, paused)).status).toBe(200);
    const added = await callApi("admin", "POST", BASE, { ...input, courseCodes: ["IT2701-101"] });
    expect(added.body).toEqual({ errors: { courseCodes: "coursesInvalid" } });
  });

  it("validates input, locks the type and refuses a price for 20", async () => {
    const bad = await callApi("admin", "POST", BASE, {
      ...input,
      name: " ",
      percentOff: 100,
      courseCodes: [],
      endsAt: "2025-01-01T00:00",
    });
    expect(bad.body).toEqual({
      errors: {
        name: "nameRequired",
        percentOff: "percentInvalid",
        courseCodes: "coursesRequired",
        endsAt: "endsBeforeStart",
      },
    });
    const unknown = await callApi("admin", "POST", BASE, { ...input, courseCodes: ["NOPE"] });
    expect(unknown.body).toEqual({ errors: { courseCodes: "coursesInvalid" } });
    const overlap = await callApi("admin", "POST", BASE, {
      ...input,
      type: "group",
      tiers: [
        { minAttendees: 2, maxAttendees: 5, percentOff: 5 },
        { minAttendees: 5, maxAttendees: 9, percentOff: 10 },
      ],
    });
    expect(overlap.body).toEqual({ errors: { tiers: "tiersInvalid" } });

    const locked = await callApi("admin", "PATCH", `${BASE}/prm-002`, input);
    expect([locked.status, locked.body]).toEqual([409, { code: "type_locked" }]);

    const many = await callApi("admin", "POST", `${BASE}/simulate`, {
      courseCode: "AI2601-101",
      attendeeCount: 20,
      asMember: false,
      at: "2026-12-22T10:00",
    });
    expect([many.status, many.body]).toEqual([409, { code: "quote_required" }]);
  });
});
