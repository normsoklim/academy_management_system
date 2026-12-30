import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PriceCheckResult, PromoCode } from "@/features/admin/promotions/codes";

import { codeStatus } from "./promo-codes";
import { callApi, stubStores } from "./test-api";

const BASE = "/promo-codes";
const input = {
  code: "spring5",
  percentOff: null,
  amountOffCents: 500,
  scope: "all",
  startsOn: "2026-01-01",
  endsOn: "2099-01-01",
  maxUses: null,
};
type One = { promoCode: PromoCode };

beforeEach(() => stubStores());
afterEach(() => vi.unstubAllGlobals());

const check = (code: string | null, extra: object = {}) =>
  callApi<{ check: PriceCheckResult }>("admin", "POST", `${BASE}/check`, {
    isMember: true,
    earlyBird: false,
    attendeeCount: 1,
    code,
    ...extra,
  });

describe("promo codes mock", () => {
  it("is for the Administrator only", async () => {
    for (const as of [null, "student", "trainer", "coordinator", "finance"] as const) {
      const status = as === null ? 401 : 403;
      expect((await callApi(as, "GET", BASE)).status).toBe(status);
      for (const path of [BASE, `${BASE}/check`, `${BASE}/AIWEEK/pause`])
        expect((await callApi(as, "POST", path, input)).status).toBe(status);
    }
  });

  it("validates a new code and keeps it unique", async () => {
    for (const bad of [
      { code: "AB" },
      { code: "NO SPACE" },
      { percentOff: 10 },
      { amountOffCents: null, percentOff: 101 },
      { endsOn: "2025-12-31" },
      { startsOn: "2026-01-01", endsOn: "2026-01-05" },
      { maxUses: 0 },
    ])
      expect((await callApi("admin", "POST", BASE, { ...input, ...bad })).status).toBe(400);
    const { body } = await callApi<{ errors: object }>("admin", "POST", BASE, {
      ...input,
      amountOffCents: 0,
      endsOn: "",
    });
    expect(Object.keys(body.errors).sort()).toEqual(["amountOffCents", "endsOn"]);
    const made = await callApi<One>("admin", "POST", BASE, input);
    expect(made.body.promoCode).toMatchObject({ code: "SPRING5", status: "draft" });
    expect((await callApi("admin", "POST", BASE, input)).status).toBe(400);
  });

  it("moves between states only along the allowed steps", async () => {
    await callApi("admin", "POST", BASE, input);
    const move = (action: string, code = "SPRING5") =>
      callApi<One>("admin", "POST", `${BASE}/${code}/${action}`);
    expect((await move("pause")).status).toBe(409);
    expect((await move("schedule")).body.promoCode.status).toBe("live");
    expect((await move("pause")).body.promoCode.status).toBe("paused");
    expect((await move("resume")).body.promoCode.status).toBe("live");
    expect((await move("schedule", "TEAMSKILLS")).status).toBe(409);
  });

  it("includes the last day and ends a used-up code", () => {
    const code = {
      code: "X",
      percentOff: 10,
      amountOffCents: null,
      scope: "all" as const,
      startsOn: "2026-12-01",
      endsOn: "2026-12-22",
      maxUses: 2,
      usedCount: 1,
      discountGivenCents: 0,
      state: "published" as const,
    };
    expect(codeStatus(code, "2026-11-30")).toBe("scheduled");
    expect(codeStatus(code, "2026-12-22")).toBe("live");
    expect(codeStatus(code, "2026-12-23")).toBe("ended");
    expect(codeStatus({ ...code, usedCount: 2 }, "2026-12-22")).toBe("ended");
  });

  it("applies only the largest discount and never goes below zero", async () => {
    await callApi("admin", "POST", BASE, { ...input, amountOffCents: 9900 });
    await callApi("admin", "POST", `${BASE}/SPRING5/schedule`);
    expect((await check("SPRING5")).body.check.totalCents).toBe(0);
    const { check: tie } = (await check(null, { attendeeCount: 10 })).body;
    expect(tie.totalCents).toBe(3400);
    expect(tie.lines.filter((l) => l.applied).map((l) => l.source)).toEqual(["group"]);
    expect((await check("NEWYEAR27")).body.check.totalCents).toBe(3600);
    expect((await check(null, { attendeeCount: 20 })).status).toBe(409);
  });

  it("uses the rates saved in Settings", async () => {
    const saved = await callApi("admin", "PATCH", "/settings", { memberPercent: 30 });
    expect(saved.status).toBe(200);
    expect((await check(null)).body.check.totalCents).toBe(2800);
    const list = await callApi<{ standing: { memberPercent: number } }>("admin", "GET", BASE);
    expect(list.body.standing.memberPercent).toBe(30);
  });
});
