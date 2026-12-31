import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PlanResponse, SettingsResponse } from "@/features/admin/settings/api";
import { dollarsToCents, priceStatuses } from "@/features/admin/settings/schema";
import type { AuditEntry } from "@/lib/api/phase2";

import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const log = (query = "") =>
  callApi<{ entries: AuditEntry[]; total: number }>("admin", "GET", `/audit-logs${query}`);

describe("system mocks", () => {
  it.each([
    ["GET", "/settings"],
    ["PATCH", "/settings"],
    ["POST", "/subscription-plans/prices"],
    ["GET", "/learning-pass-plan"],
    ["POST", "/learning-pass-plan/prices"],
    ["GET", "/audit-logs"],
  ])("%s %s is for the Administrator only", async (method, path) => {
    const body = method === "GET" ? undefined : {};
    expect((await callApi(null, method, path, body)).status).toBe(401);
    for (const role of ["student", "trainer", "coordinator", "finance"] as const)
      expect((await callApi(role, method, path, body)).status).toBe(403);
  });

  it("saves settings and logs only what changed", async () => {
    const { status, body } = await callApi<SettingsResponse>("admin", "PATCH", "/settings", {
      khqrHoldMinutes: 45,
      transferHoldHours: 48,
    });
    expect(status).toBe(200);
    expect(body.settings.khqrHoldMinutes).toBe(45);
    expect(body.updatedBy?.id).toBe("usr-admin");
    const [entry] = (await log("?objectType=settings")).body.entries;
    expect(entry.changes).toEqual([{ field: "khqrHoldMinutes", from: 30, to: 45 }]);
  });

  it("rejects values outside the contract ranges", async () => {
    const { status, body } = await callApi("admin", "PATCH", "/settings", {
      khqrHoldMinutes: 4,
      membershipGraceDays: 31,
      defaultCompletionRules: { minAttendance: 80, assessment: "score", passMark: null },
    });
    expect(status).toBe(400);
    expect(body.errors).toEqual({
      khqrHoldMinutes: "settingInvalid",
      membershipGraceDays: "settingInvalid",
      passMark: "passMarkInvalid",
    });
  });

  it("saves grouped settings one field per log line and validates them", async () => {
    const before = (await callApi<SettingsResponse>("admin", "GET", "/settings")).body;
    const { academy, notifications } = before.settings;
    await callApi("admin", "PATCH", "/settings", {
      memberPercent: 15,
      notifications: { ...notifications, newProof: false },
    });
    const [entry] = (await log("?objectType=settings")).body.entries;
    expect(entry.changes).toEqual([
      { field: "memberPercent", from: 10, to: 15 },
      { field: "notifications.newProof", from: true, to: false },
    ]);
    const bad = await callApi("admin", "PATCH", "/settings", {
      academy: { ...academy, name: " ", email: "nope" },
      earlyBirdDays: 400,
      notifications: { newProof: true },
    });
    expect(bad.status).toBe(400);
    expect(bad.body.errors).toMatchObject({
      name: "required",
      email: "emailInvalid",
      earlyBirdDays: "daysInvalid",
    });
  });

  it("logs a change to the academy phone", async () => {
    const { academy } = (await callApi<SettingsResponse>("admin", "GET", "/settings")).body
      .settings;
    await callApi("admin", "PATCH", "/settings", {
      academy: { ...academy, phone: "012-000-222" },
    });
    const [entry] = (await log("?objectType=settings")).body.entries;
    expect(entry.changes).toEqual([
      { field: "academy.phone", from: "012-000-111", to: "012-000-222" },
    ]);
  });

  it("adds a price, replaces the one for the same date and refuses the past", async () => {
    const add = (priceCents: number, effectiveFrom: string) =>
      callApi<PlanResponse & { errors?: object }>("admin", "POST", "/subscription-plans/prices", {
        priceCents,
        effectiveFrom,
      });
    await add(2000, "2099-01-01");
    const { status, body } = await add(2500, "2099-01-01");
    expect(status).toBe(201);
    expect(body.plan.prices.filter((p) => p.effectiveFrom === "2099-01-01")).toHaveLength(1);
    expect(body.plan.prices[0].priceCents).toBe(2500);
    expect((await add(0, "2000-01-01")).body.errors).toEqual({
      priceCents: "priceInvalid",
      effectiveFrom: "effectiveFromInvalid",
    });
  });

  it("filters the log, newest first, and hides contact details", async () => {
    const all = (await log("?pageSize=100")).body;
    expect(all.total).toBeGreaterThan(20);
    expect(all.entries.map((e) => e.at)).toEqual(
      [...all.entries.map((e) => e.at)].sort().reverse(),
    );
    const mine = (await log("?actorId=usr-2026-00005&from=2026-12-03&to=2026-12-03")).body;
    expect(mine.entries.map((e) => e.objectType)).toEqual(["refund"]);
    expect((await log("?objectId=ENR-2026-000013")).body.total).toBe(1);

    await auditStore.write([
      {
        ...all.entries[0],
        objectId: "x",
        changes: [{ field: "payerEmail", from: null, to: "a@example.com" }],
      },
    ]);
    expect((await log("?objectId=x")).body.entries[0].changes).toEqual([]);
  });
});

describe("price helpers", () => {
  it("marks the current, scheduled and past prices", () => {
    const prices = ["2027-02-01", "2026-10-01", "2026-03-01"].map((effectiveFrom) => ({
      effectiveFrom,
    }));
    expect(priceStatuses(prices, "2026-12-22")).toEqual(["scheduled", "current", "past"]);
  });

  it("turns typed dollars into cents", () => {
    expect(dollarsToCents("19.99")).toBe(1999);
    expect(dollarsToCents("1e3")).toBeNaN();
    expect(dollarsToCents("")).toBeNaN();
  });
});
