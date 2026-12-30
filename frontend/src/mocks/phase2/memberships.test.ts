import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminMembership, MembershipReport } from "@/features/admin/memberships/api";
import type { MyPayment } from "@/features/account/payments";
import type { Membership, PublicPlan } from "@/features/membership/api";
import { boardStatus, renewalWeeks, selectMember } from "@/features/admin/memberships/rules";

import { paymentsStore } from "./checkout-store";
import { membershipStore } from "./memberships";
import { seedPayments } from "./payments-seed";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

type List = {
  memberships: AdminMembership[];
  total: number;
  statusCounts: Record<string, number>;
};

const list = async (query = "") =>
  (await callApi<List>("admin", "GET", `/memberships${query}`)).body;
const find = async (email: string) => (await list(`?q=${email}`)).memberships[0];
const post = (id: string, action: "extend" | "cancel" | "resume" | "reminder", body?: object) =>
  callApi<{ membership: AdminMembership; code?: string; errors?: Record<string, string> }>(
    "admin",
    "POST",
    `/memberships/${id}/${action}`,
    body,
  );

/** A paid membership with a chosen end date; checkout.test.ts covers paying. */
async function membershipStatus(id: string, status: "active", currentPeriodEnd: string) {
  const all = await membershipStore.read();
  await membershipStore.write(
    all.map((m) => (m.id === id ? { ...m, status, currentPeriodEnd, payToken: null } : m)),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T10:00:00+07:00"));
  stubStores();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("membership mocks", () => {
  it("has a sample member behind every sample membership payment", async () => {
    const members = await membershipStore.read();
    for (const payment of seedPayments.filter((p) => p.type === "membership")) {
      const member = members.find((m) => m.id === payment.reference);
      expect(member).toMatchObject({ email: payment.payerEmail, studentId: payment.studentId });
      const day = payment.createdAt.slice(0, 10);
      expect(member!.payments.some((p) => p.at.startsWith(day))).toBe(true);
    }
  });

  it("allows the Administrator only", async () => {
    const calls = [
      ["GET", "/memberships"],
      ["GET", "/reports/memberships"],
      ["POST", "/memberships/mem-000006/extend"],
      ["POST", "/memberships/mem-000006/cancel"],
      ["POST", "/memberships/mem-000006/resume"],
      ["POST", "/memberships/mem-000006/reminder"],
    ];
    for (const [method, path] of calls) {
      const body = method === "POST" ? { reason: "x", until: "2027-06-01" } : undefined;
      expect((await callApi(null, method, path, body)).status).toBe(401);
      for (const role of ["student", "trainer", "coordinator", "finance"] as const)
        // A student gets their own membership from the same address.
        expect((await callApi(role, method, path, body)).status).toBe(
          role === "student" && path === "/memberships" ? 200 : 403,
        );
    }
  });

  it("filters by status and search, and counts every status", async () => {
    const body = await list("?status=grace&status=bogus");
    expect(body.memberships.map((m) => m.status)).toEqual(["grace"]);
    expect(body.statusCounts).toMatchObject({
      pending_payment: 1,
      grace: 1,
      cancelled: 1,
      expired: 2,
    });
    expect((await find("STU-2026-00021")).name).toBe("Mao Vuthy");
    expect(await list("?status=expired&q=sreymom")).toMatchObject({ memberships: [], total: 0 });
  });

  it("maps states onto the board's words", async () => {
    const counts: Record<string, number> = {};
    for (const m of (await list()).memberships)
      counts[boardStatus(m)] = (counts[boardStatus(m)] ?? 0) + 1;
    expect(counts).toEqual({ waiting: 2, active: 4, ending: 1, expired: 1, cancelled: 1 });
  });

  it("moves memberships on as their dates pass", async () => {
    vi.setSystemTime(new Date("2026-12-25T10:00:00+07:00"));
    // The grace days are over, but Finance is still checking the transfer.
    expect(await find("ouk.rotha@example.com")).toMatchObject({
      status: "grace",
      benefitActive: true,
    });
    expect((await find("mao.vuthy@example.com")).status).toBe("cancelled");
    vi.setSystemTime(new Date("2026-12-28T10:00:00+07:00"));
    expect(await find("seng.pisey@example.com")).toMatchObject({
      status: "grace",
      benefitActive: true,
    });
    expect(boardStatus(await find("mao.vuthy@example.com"))).toBe("cancelled");
  });

  it("ends benefits at once when a grace member is cancelled", async () => {
    const m = await find("ouk.rotha@example.com");
    const ok = await post(m.id, "cancel", { reason: "Asked by phone" });
    expect(ok.body.membership).toMatchObject({ status: "cancelled", benefitActive: false });
  });

  it("sends a reminder to active or expired members and records it", async () => {
    const m = await find("nhem.dalin@example.com");
    const ok = await post(m.id, "reminder");
    expect(ok.body.membership.reminderSentAt).not.toBeNull();
    expect((await auditStore.read())[0]).toMatchObject({ action: "membership.reminder_sent" });
    const pending = await find("chan.sreymom@example.com");
    expect((await post(pending.id, "reminder")).status).toBe(409);
  });

  it("keeps an ending membership, but not one that already ended", async () => {
    const ok = await post((await find("mao.vuthy@example.com")).id, "resume");
    expect(ok.body.membership).toMatchObject({ status: "active", cancelledAt: null });
    expect((await auditStore.read())[0]).toMatchObject({ action: "membership.resumed" });
    expect((await post((await find("tep.navy@example.com")).id, "resume")).status).toBe(409);
  });

  it("extends a membership and records it", async () => {
    const m = await find("seng.pisey@example.com");
    for (const until of ["2026-12-27", "2026-12-01", "nope"]) {
      const bad = await post(m.id, "extend", { until, reason: "Goodwill" });
      expect(bad.body.errors).toEqual({ until: "untilInvalid" });
    }
    await post(m.id, "reminder");
    const ok = await post(m.id, "extend", { until: "2027-02-01", reason: " Goodwill " });
    expect(ok.body.membership.reminderSentAt).toBeNull();
    expect(ok.body.membership).toMatchObject({
      status: "active",
      currentPeriodEnd: "2027-02-01T23:59:59+07:00",
    });
    expect((await auditStore.read())[0]).toMatchObject({
      action: "membership.extended",
      reason: "Goodwill",
    });
  });

  it("cancels only active or grace, keeping benefits until the period ends", async () => {
    const m = await find("nhem.dalin@example.com");
    expect((await post(m.id, "cancel", { reason: " " })).body.errors).toEqual({
      reason: "reasonRequired",
    });
    const ok = await post(m.id, "cancel", { reason: "Asked by phone" });
    expect(ok.body.membership).toMatchObject({ status: "cancelled", benefitActive: true });
    expect((await post(m.id, "cancel", { reason: "Again" })).body.code).toBe("invalid_status");

    const pending = await find("chan.sreymom@example.com");
    const refused = await post(pending.id, "extend", { until: "2027-02-01", reason: "x" });
    expect(refused.status).toBe(409);
    expect((await post("mem-missing", "cancel", { reason: "x" })).status).toBe(404);
  });

  it("reports current members and the changes inside the dates", async () => {
    const { body } = await callApi<MembershipReport>(
      "admin",
      "GET",
      "/reports/memberships?from=2026-12-01&to=2026-12-22",
    );
    expect(body.summary).toMatchObject({ active: 6, new: 1, cancelled: 1, expired: 1 });
    expect(body.byPeriod.map((p) => p.period)).toEqual(["2026-12"]);
  });

  it("keeps the cancelled member selected under the Active filter", async () => {
    const m = await find("seng.pisey@example.com");
    await post(m.id, "cancel", { reason: "Asked by phone" });
    const all = (await list()).memberships;
    const active = all.filter((x) => boardStatus(x) === "active");
    expect(selectMember(all, active, m.id)?.id).toBe(m.id);
    expect(selectMember(all, active, null)?.name).toBe("Nhem Dalin");
  });

  it("prices each payment by the plan price on its day", async () => {
    const m = await find("tep.navy@example.com");
    expect(m.payments.map((p) => p.amountCents)).toEqual([1500, 1200]);
  });

  it("counts renewals ahead by week from today", async () => {
    const weeks = renewalWeeks((await list()).memberships, Date.now());
    // Only active members: 27, 30 Dec, 2 and 10 Jan.
    expect(weeks.map((w) => w.count)).toEqual([1, 2, 1, 0, 0]);
  });
});

describe("joining as a student", () => {
  type Mine = { membership: Membership | null; code?: string };
  const plan = async () =>
    (await callApi<{ plan: PublicPlan | null }>(null, "GET", "/subscription-plans")).body.plan;

  it("shows today's price to anyone, and nothing before the first price", async () => {
    expect(await plan()).toMatchObject({ priceCents: 1500, discountPercent: 10 });
    vi.setSystemTime(new Date("2027-02-01T00:30:00+07:00"));
    expect((await plan())?.priceCents).toBe(1800);
    vi.setSystemTime(new Date("2026-02-01T10:00:00+07:00"));
    expect(await plan()).toBeNull();
    expect((await callApi("student", "POST", "/memberships/purchase", {})).body.code).toBe(
      "plan_unavailable",
    );
  });

  it("is for students only", async () => {
    for (const [method, path] of [
      ["GET", "/memberships"],
      ["POST", "/memberships/purchase"],
    ] as const) {
      const body = method === "POST" ? {} : undefined;
      expect((await callApi(null, method, path, body)).status).toBe(401);
      for (const role of ["trainer", "coordinator", "finance", "admin"] as const)
        // The Administrator gets the list of all members from the same address.
        expect((await callApi(role, method, path, body)).status).toBe(
          role === "admin" && method === "GET" ? 200 : 403,
        );
    }
  });

  it("waits for payment, makes one order on a double click, and reaches the admin list", async () => {
    expect((await callApi<Mine>("student", "GET", "/memberships")).body.membership).toBeNull();
    const first = await callApi<Mine>("student", "POST", "/memberships/purchase", {});
    expect(first.status).toBe(201);
    expect(first.body.membership).toMatchObject({
      status: "pending_payment",
      benefitActive: false,
      priceCents: 1500,
      canRenew: false,
      canCancel: false,
    });
    expect(first.body.membership?.payToken).toBeTruthy();
    const again = await callApi<Mine>("student", "POST", "/memberships/purchase", {});
    expect(again.status).toBe(200);
    expect(again.body.membership?.id).toBe(first.body.membership?.id);
    expect((await list("?q=student@example.com")).total).toBe(1);
  });

  it("refuses a member and lets an expired one join again", async () => {
    await callApi("student", "POST", "/memberships/purchase", {});
    const m = await find("student@example.com");
    await membershipStatus(m.id, "active", "2027-01-22T10:00:00+07:00");
    expect((await callApi<Mine>("student", "POST", "/memberships/purchase", {})).body.code).toBe(
      "already_member",
    );
    vi.setSystemTime(new Date("2027-01-26T10:00:00+07:00"));
    expect((await callApi("student", "POST", "/memberships/purchase", {})).status).toBe(201);
    const latest = await callApi<Mine>("student", "GET", "/memberships");
    expect(latest.body.membership?.status).toBe("pending_payment");
  });

  it("renews as one open order and closes it on cancel", async () => {
    await callApi("student", "POST", "/memberships/purchase", {});
    expect((await callApi("student", "POST", "/memberships/renew", {})).status).toBe(409);
    expect((await callApi("student", "POST", "/memberships/cancel", {})).status).toBe(409);
    const m = await find("student@example.com");
    await membershipStatus(m.id, "active", "2027-01-22T10:00:00+07:00");

    const renew = () => callApi<Mine>("student", "POST", "/memberships/renew", {});
    const first = await renew();
    // Starting a renewal does not add a month: only a verified payment does.
    expect(first.body.membership).toMatchObject({
      status: "active",
      currentPeriodEnd: "2027-01-22T10:00:00+07:00",
    });
    expect((await renew()).body.membership?.payToken).toBe(first.body.membership?.payToken);
    const entries = (await auditStore.read()).filter(
      (e) => e.action === "membership.renewal_started",
    );
    expect(entries).toHaveLength(1);
    expect(await find("student@example.com")).not.toHaveProperty("payToken");

    const cancelled = await callApi<Mine>("student", "POST", "/memberships/cancel", {});
    expect(cancelled.body.membership).toMatchObject({
      status: "cancelled",
      benefitActive: true,
      canRenew: true,
      canCancel: false,
      payToken: null,
    });
    vi.setSystemTime(new Date("2027-01-23T10:00:00+07:00"));
    expect((await renew()).body.code).toBe("invalid_status");
  });

  it("ends benefits at once when cancelled in the grace days", async () => {
    await callApi("student", "POST", "/memberships/purchase", {});
    const m = await find("student@example.com");
    await membershipStatus(m.id, "active", "2026-12-21T10:00:00+07:00");
    const mine = await callApi<Mine>("student", "GET", "/memberships");
    expect(mine.body.membership).toMatchObject({ status: "grace", canRenew: true });
    const ended = await callApi<Mine>("student", "POST", "/memberships/cancel", {});
    expect(ended.body.membership).toMatchObject({ status: "expired", benefitActive: false });
  });

  it("lists only the student's own membership payments", async () => {
    type Payments = { payments: MyPayment[]; total: number };
    const get = (as: "student" | "coordinator" | null) =>
      callApi<Payments>(as, "GET", "/payments?type=membership");
    expect((await get("student")).body.total).toBe(0);
    expect((await get("coordinator")).status).toBe(403);
    expect((await get(null)).status).toBe(401);
    const all = await paymentsStore.read();
    await paymentsStore.write(
      all.map((p) =>
        p.payerName === "Yim Chantha" ? { ...p, payerEmail: "student@example.com" } : p,
      ),
    );
    const { body } = await get("student");
    expect(body.payments.map((p) => [p.createdAt.slice(0, 10), p.status])).toEqual([
      ["2026-12-02", "paid"],
      ["2026-11-02", "paid"],
    ]);
  });
});
