import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OnlineIncome } from "@/features/admin/finance/api";
import type { LearningReport } from "@/features/admin/reports/api";
import type { FinanceReport } from "@/lib/api/phase2";

import { sampleEvents } from "./learning-reports";
import { paymentsStore } from "./payments";
import { seedPayments } from "./payments-seed";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const learning = async (query = "") =>
  (await callApi<LearningReport>("coordinator", "GET", `/reports/learning${query}`)).body;
const sum = <T>(rows: T[], value: (row: T) => number) =>
  rows.reduce((total, row) => total + value(row), 0);

describe("learning activity report", () => {
  it("is for academy.manage, the income for finance.view", async () => {
    for (const [path, allowed] of [
      ["/reports/learning", ["coordinator", "admin"]],
      ["/reports/online-income", ["finance", "admin"]],
    ] as const) {
      expect((await callApi(null, "GET", path)).status).toBe(401);
      for (const role of ["student", "trainer", "coordinator", "finance", "admin"] as const)
        expect((await callApi(role, "GET", path)).status).toBe(
          (allowed as readonly string[]).includes(role) ? 200 : 403,
        );
    }
  }, 20_000);

  it("adds up, counts a learner once in the summary and follows the filters", async () => {
    const all = await learning();
    expect(sampleEvents.every((e) => e.day >= "2026-10-01" && e.day <= "2026-12-30")).toBe(true);
    for (const key of ["lessonsFinished", "quizTries", "coursesFinished"] as const) {
      expect(all.summary[key]).toBeGreaterThan(0);
      expect(sum(all.byPeriod, (r) => r[key])).toBe(all.summary[key]);
      expect(sum(all.byCourse, (r) => r[key])).toBe(all.summary[key]);
    }
    expect(all.summary.activeLearners).toBe(new Set(sampleEvents.map((e) => e.learner)).size);
    expect(sum(all.byPeriod, (r) => r.activeLearners)).toBeGreaterThan(all.summary.activeLearners);

    const some = await learning("?from=2026-11-01&to=2026-11-30&category=LAW&groupBy=day");
    expect(some.byCourse.map((c) => c.category)).toEqual(["LAW"]);
    expect(some.byPeriod.every((r) => r.period.startsWith("2026-11-"))).toBe(true);
    expect(some.summary.lessonsFinished).toBeLessThan(all.summary.lessonsFinished);
    expect((await learning("?from=2027-01-01")).summary).toMatchObject({
      activeLearners: 0,
      quizPassPercent: null,
    });
  }, 20_000);
});

describe("online income", () => {
  it("has the same net as the finance report, with a refund", async () => {
    // The seed has no online sales yet, so some seeded payments stand in for them.
    const refunded = seedPayments.find((p) => p.refunds.length > 0)!;
    const sold = seedPayments.filter((p) => p.paidAt && p !== refunded).slice(0, 4);
    await paymentsStore.write(
      seedPayments.map((p) =>
        p === refunded || p === sold[0] || p === sold[1]
          ? { ...p, type: "online_course" as const, courseCode: "LAW2601-201" }
          : sold.includes(p)
            ? { ...p, type: "learning_pass" as const, courseCode: null }
            : p,
      ),
    );
    const get = async <T>(path: string) => (await callApi<T>("finance", "GET", path)).body;
    for (const query of ["", "&from=2026-12-01&to=2026-12-31"]) {
      const income = await get<OnlineIncome>(`/reports/online-income?${query}`);
      const types = await Promise.all(
        ["online_course", "learning_pass"].map((type) =>
          get<FinanceReport>(`/reports/finance?type=${type}${query}`),
        ),
      );
      const net = sum(types, (r) => r.summary.netCents);
      expect(income.single.netCents + income.pass.netCents).toBe(net);
      expect(sum(income.byPeriod, (r) => r.singleNetCents + r.passNetCents)).toBe(net);
      expect(sum(income.byCourse, (r) => r.netCents)).toBe(income.single.netCents);
      expect(income.single.sharePercent! + income.pass.sharePercent!).toBe(100);
    }
    const all = await get<OnlineIncome>("/reports/online-income");
    expect(all.single.refundedCents).toBe(refunded.refundedCents);
  }, 20_000);
});
