import { getResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CourseAccess } from "@/features/admin/course-access/api";

import { accessChanges } from "./access-changes";
import { courseAccessHandlers } from "./course-access";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

const START = Date.parse("2026-12-28T10:00:00+07:00");
const DAY = 86_400_000;

beforeEach(() => {
  // Only the clock is fake: the mocks still wait with real timers.
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  stubStores();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

type Body = { access: CourseAccess; code?: string; errors?: Record<string, string> };

async function admin(method: string, path: string, body?: unknown, as = "admin") {
  const response = await getResponse(
    courseAccessHandlers,
    new Request(`http://localhost/api/v1/course-access${path}`, {
      method,
      headers: { cookie: `aa_access=1; aa_refresh=${as}%40example.com` },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { baseUrl: "http://localhost" },
  );
  return { status: response!.status, body: (await response!.json()) as Body };
}
const list = async () =>
  (await admin("GET", "?pageSize=100")).body.access as unknown as CourseAccess[];
const row = async (id: string) => (await list()).find((a) => a.id === id)!;
const extend = (id: string, reason = "Asked by phone") =>
  admin("POST", `/${id}/extend`, { reason });
const remove = (id: string) => admin("POST", `/${id}/remove`, { reason: "Refund approved" });

it("is for the Administrator only", async () => {
  for (const as of ["trainer", "coordinator", "finance"]) {
    expect((await admin("GET", "", undefined, as)).status).toBe(403);
    expect((await admin("POST", "/access-1/remove", { reason: "x" }, as)).status).toBe(403);
  }
});

it("lists the seed rows with what may be done to each", async () => {
  const all = await list();
  expect(all.map((a) => [a.status, a.canExtend, a.canRemove])).toEqual([
    ["active", true, true],
    ["active", true, true],
    ["waiting", false, false],
    ["active", true, true],
    ["active", true, true],
    ["ended", true, false],
    ["active", true, true],
    ["active", false, true],
  ]);
  expect(all[2]!.until).toBeNull();
  expect(all[7]).toMatchObject({ until: null, paidBy: null });
});

it("needs a reason of at most 300 characters", async () => {
  expect(await extend("access-1", "  ")).toMatchObject({
    status: 400,
    body: { errors: { reason: "reasonRequired" } },
  });
  expect((await extend("access-1", "x".repeat(301))).body.errors!.reason).toBe("reasonTooLong");
  expect((await extend("nothing")).body.code).toBe("access_not_found");
});

it("extends from the end of active access and from today for ended access", async () => {
  const before = (await row("access-1")).until!;
  const active = (await extend("access-1")).body.access;
  expect(Date.parse(active.until!)).toBe(Date.parse(before) + 30 * DAY);
  const ended = (await extend("access-6")).body.access;
  expect(ended).toMatchObject({ status: "active", canRemove: true });
  expect(Date.parse(ended.until!)).toBe(START + 30 * DAY);
  expect((await auditStore.read())[0]).toMatchObject({
    action: "access.extended",
    objectType: "course_access",
    objectId: "access-6",
    reason: "Asked by phone",
  });
});

it("removes for good, and refuses what is not allowed", async () => {
  expect((await remove("access-1")).body.access).toMatchObject({
    status: "removed",
    canExtend: false,
    canRemove: false,
  });
  expect((await accessChanges.read())["access-1"]!.removedAt).not.toBeNull();
  for (const answer of [
    await remove("access-1"),
    await extend("access-1"),
    await extend("access-3"),
    await extend("access-8"),
    await remove("access-6"),
  ])
    expect(answer).toMatchObject({ status: 409, body: { code: "invalid_status" } });
});

it("lists what a student bought, waiting while Finance checks the transfer", async () => {
  const student = <T>(method: string, path: string, body?: unknown) =>
    callApi<T>("student", method, path, body, {
      cookie: "aa_access=1; aa_refresh=empty%40example.com",
    });
  const { payToken } = (
    await student<{ payToken: string }>("POST", "/me/online-courses/TAX2601-101/order")
  ).body;
  const id = "empty@example.com:TAX2601-101";
  expect(await row(id)).toBeUndefined();

  const paid = await callApi<{ order: { payment: { id: string } } }>(null, "POST", "/payments", {
    payToken,
    method: "bank_transfer",
  });
  await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-1" });
  expect(await row(id)).toMatchObject({
    status: "waiting",
    until: null,
    paidBy: "bank_transfer",
    canExtend: false,
  });

  await callApi("finance", "POST", `/payments/${paid.body.order.payment.id}/verify`, {
    decision: "approve",
  });
  expect(await row(id)).toMatchObject({ status: "active", until: "2027-06-28T03:00:00.000Z" });

  // Over: it keeps its last day.
  vi.setSystemTime(START + 200 * DAY);
  expect(await row(id)).toMatchObject({ status: "ended", until: "2027-06-28T03:00:00.000Z" });
});

it("changes what the student can open, and a refund ends an extension too", async () => {
  type Course = { access: { source: string; expiresAt: string | null }[]; locked: string | null };
  const student = async <T>(method: string, path: string) =>
    callApi<T>("student", method, path, undefined, {
      cookie: "aa_access=1; aa_refresh=empty%40example.com",
    });
  const buy = async (path: string) => {
    const { payToken } = (await student<{ payToken: string }>("POST", path)).body;
    const { body } = await callApi<{ order: { payment: { id: string } } }>(
      null,
      "POST",
      "/payments",
      {
        payToken,
        method: "bank_transfer",
      },
    );
    await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-9" });
    const { id } = body.order.payment;
    await callApi("finance", "POST", `/payments/${id}/verify`, { decision: "approve" });
    return id;
  };
  const open = async (code: string) =>
    (await student<Course>("GET", `/me/online-courses/${code}`)).body;

  const payment = await buy("/me/online-courses/TAX2601-101/order");
  const { until } = (await extend("empty@example.com:TAX2601-101")).body.access;
  expect((await open("TAX2601-101")).access).toEqual([{ source: "purchase", expiresAt: until }]);
  const refund = await callApi(
    "finance",
    "POST",
    `/payments/${payment}/refunds`,
    { amountCents: 2200, reason: "Asked by email", method: "manual", manualReference: "R-1" },
    { "Idempotency-Key": crypto.randomUUID() },
  );
  expect(refund.status).toBeLessThan(300);
  expect(await open("TAX2601-101")).toMatchObject({ access: [], locked: "refunded" });
  expect(await row("empty@example.com:TAX2601-101")).toMatchObject({
    status: "ended",
    canExtend: false,
  });

  await buy("/me/online-courses/LAW2601-201/order");
  await remove("empty@example.com:LAW2601-201");
  expect(await open("LAW2601-201")).toMatchObject({ access: [], locked: "revoked" });
  expect(await student("POST", "/me/online-courses/LAW2601-201/order")).toMatchObject({
    status: 409,
    body: { code: "access_revoked" },
  });

  await buy("/me/learning-pass/order");
  await remove("empty@example.com:pass");
  const library = await student<{ pass: unknown; passOffer: unknown }>("GET", "/me/online-courses");
  expect(library.body).toMatchObject({ pass: null, passOffer: null });
  expect((await student("POST", "/me/learning-pass/order")).status).toBe(409);
}, 20_000);

describe("the student page and the staff list agree", () => {
  const COURSE = "/me/online-courses/TAX2601-101/order";
  const PASS = "/me/learning-pass/order";
  const passId = "empty@example.com:pass";
  const wait = (days: number) => vi.setSystemTime(Date.now() + days * DAY);
  const student = async <T>(method: string, path: string) =>
    callApi<T>("student", method, path, undefined, {
      cookie: "aa_access=1; aa_refresh=empty%40example.com",
    });
  const send = async (path: string) => {
    const { payToken } = (await student<{ payToken: string }>("POST", path)).body;
    const { body } = await callApi<{ order: { payment: { id: string } } }>(
      null,
      "POST",
      "/payments",
      { payToken, method: "bank_transfer" },
    );
    await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-9" });
    return body.order.payment.id;
  };
  const approve = (id: string) =>
    callApi("finance", "POST", `/payments/${id}/verify`, { decision: "approve" });
  const buy = async (path: string) => {
    const id = await send(path);
    await approve(id);
    return id;
  };
  const refund = async (id: string, amountCents: number) =>
    expect(
      (
        await callApi(
          "finance",
          "POST",
          `/payments/${id}/refunds`,
          { amountCents, reason: "Asked by email", method: "manual", manualReference: "R-1" },
          { "Idempotency-Key": crypto.randomUUID() },
        )
      ).status,
    ).toBe(201);
  const pass = async () =>
    (await student<{ pass: { currentPeriodEnd: string } | null }>("GET", "/me/online-courses")).body
      .pass;

  it("keeps an ended pass closed while a late transfer is checked", async () => {
    await buy(PASS);
    wait(90);
    await send(PASS);
    expect(await pass()).toBeNull();
    expect((await row(passId))!.status).toBe("waiting");
  }, 20_000);

  it("ends an extension with the payment it was given on", async () => {
    await buy(COURSE);
    wait(200);
    const second = await buy(COURSE);
    await extend("empty@example.com:TAX2601-101");
    await refund(second, 2200);
    expect(
      (await student<{ access: unknown[] }>("GET", "/me/online-courses/TAX2601-101")).body.access,
    ).toEqual([]);
    expect((await row("empty@example.com:TAX2601-101"))!.status).toBe("ended");

    await buy(PASS);
    wait(32);
    const month = await buy(PASS);
    await extend(passId);
    await refund(month, 1200);
    wait(3);
    expect(await pass()).toBeNull();
    expect((await row(passId))!.status).toBe("ended");
  }, 20_000);

  it("adds a renewal that was waiting to an extension given meanwhile", async () => {
    await buy(PASS);
    wait(32);
    const month = await send(PASS);
    const { until } = (await extend(passId)).body.access;
    await approve(month);
    const end = (await pass())!.currentPeriodEnd;
    expect(end).toBe((await row(passId))!.until);
    expect(Date.parse(end)).toBeGreaterThanOrEqual(Date.parse(until!) + 28 * DAY);
  }, 20_000);

  it("closes the pay link when access is removed", async () => {
    await buy(PASS);
    wait(32);
    const { payToken } = (await student<{ payToken: string }>("POST", PASS)).body;
    await remove(passId);
    const paid = await callApi(null, "POST", "/payments", { payToken, method: "khqr" });
    expect(paid.status).toBe(409);
    expect((await student("POST", PASS)).status).toBe(409);
    expect(await pass()).toBeNull();
  }, 20_000);

  it("keeps removed access closed when a transfer was already sent, and hands it to Finance", async () => {
    await buy(PASS);
    wait(32);
    const id = await send(PASS);
    await remove(passId);
    const { payment } = (
      await callApi<{ payment: { status: string } }>("finance", "GET", `/payments/${id}`)
    ).body;
    expect(payment.status).toBe("under_review");
    await approve(id);
    expect(await pass()).toBeNull();
    expect((await row(passId))!.status).toBe("removed");
  }, 20_000);
});

describe("giving a course by hand", () => {
  const TAX = "/me/online-courses/TAX2601-101";
  // CHAN Sopheak
  const give = (over: object = {}, as = "admin") =>
    admin(
      "POST",
      "",
      {
        studentId: "STU-2026-00004",
        courseCode: "TAX2601-101",
        until: "2027-01-31",
        reason: "Scholarship",
        ...over,
      },
      as,
    );
  const student = async <T>(method: string, path: string) =>
    callApi<T>("student", method, path, undefined, {
      cookie: "aa_access=1; aa_refresh=sopheak.chan%40example.com",
    });
  type Course = { access: { source: string; expiresAt: string | null }[]; locked: string | null };
  const tax = async () => (await student<Course>("GET", TAX)).body;
  const listed = async () =>
    (await student<{ courses: { code: string }[] }>("GET", "/me/learning")).body.courses.some(
      (c) => c.code === "TAX2601-101",
    );

  it("checks who gives, and every field", async () => {
    for (const as of ["trainer", "coordinator", "finance"])
      expect((await give({}, as)).status).toBe(403);
    expect((await give({ studentId: "Sopheak", courseCode: "", reason: " " })).body.errors).toEqual(
      { studentId: "studentRequired", courseCode: "courseRequired", reason: "reasonRequired" },
    );
    expect((await give({ until: "" })).body.errors!.until).toBe("untilRequired");
    expect((await give({ until: undefined })).body.errors!.until).toBe("untilRequired");
    expect((await give({ until: "2026-12-27" })).body.errors!.until).toBe("untilPast");
    expect((await give({ studentId: "STU-2026-99999" })).body.code).toBe("student_not_found");
    expect((await give({ courseCode: "TAX0000-000" })).body.code).toBe("course_not_found");
    expect(await tax()).toMatchObject({ access: [] });
  });

  it("opens the course until the end of the last day, and can be extended", async () => {
    const { status, body } = await give();
    const until = "2027-01-31T16:59:59.000Z";
    expect(status).toBe(201);
    expect(body.access).toMatchObject({ status: "active", paidBy: null, until });
    expect(body.access.id).not.toContain("@");
    expect((await tax()).access).toEqual([{ source: "grant", expiresAt: until }]);
    expect(await listed()).toBe(true);
    expect((await auditStore.read())[0]).toMatchObject({
      action: "access.given",
      reason: "Scholarship",
    });
    expect((await give()).body.code).toBe("already_owned");
    expect((await student<Body>("POST", `${TAX}/order`)).body.code).toBe("already_owned");

    const longer = (await extend(body.access.id)).body.access.until;
    expect(Date.parse(longer!)).toBe(Date.parse(until) + 30 * DAY);
    expect((await tax()).access).toEqual([{ source: "grant", expiresAt: longer }]);
    vi.setSystemTime(Date.parse(longer!) + 1000);
    expect(await tax()).toMatchObject({ access: [], locked: "expired" });
    expect((await row(body.access.id)).status).toBe("ended");
    expect((await give({ until: null })).body.access).toMatchObject({
      until: null,
      canExtend: false,
      canRemove: true,
    });
    expect((await tax()).access).toEqual([{ source: "grant", expiresAt: null }]);
  }, 20_000);

  it("closes the pay link when an ended gift is extended, and shows the longest gift", async () => {
    const first = (await give()).body.access;
    vi.setSystemTime(Date.parse("2027-02-10T10:00:00+07:00"));
    const { payToken } = (await student<{ payToken: string }>("POST", `${TAX}/order`)).body;
    expect((await extend(first.id)).body.access.status).toBe("active");
    const paid = await callApi(null, "POST", "/payments", { payToken, method: "khqr" });
    expect(paid.status).toBe(409);
    expect((await student<Body>("POST", `${TAX}/order`)).body.code).toBe("already_owned");

    vi.setSystemTime(Date.parse("2027-04-01T10:00:00+07:00"));
    expect((await give({ until: null })).status).toBe(201);
    await extend(first.id);
    expect((await tax()).access).toEqual([{ source: "grant", expiresAt: null }]);
  }, 20_000);

  it("takes a gift back, and the student can still buy the course", async () => {
    const { payToken } = (await student<{ payToken: string }>("POST", `${TAX}/order`)).body;
    const { access } = (await give()).body;
    // The open pay link is closed: nobody pays for a gift.
    const paid = await callApi(null, "POST", "/payments", { payToken, method: "khqr" });
    expect(paid.status).toBe(409);
    await remove(access.id);
    expect((await tax()).access).toEqual([]);
    expect(await listed()).toBe(false);
    expect((await student("POST", `${TAX}/order`)).status).toBe(201);
  }, 20_000);

  it("refuses while Finance checks a transfer, and leaves a bought course alone", async () => {
    const { payToken } = (await student<{ payToken: string }>("POST", `${TAX}/order`)).body;
    const { body } = await callApi<{ order: { payment: { id: string } } }>(
      null,
      "POST",
      "/payments",
      { payToken, method: "bank_transfer" },
    );
    await callApi(null, "POST", "/payments/transfer", { payToken, transferReference: "TRF-9" });
    expect((await give()).body.code).toBe("already_owned");
    await callApi("finance", "POST", `/payments/${body.order.payment.id}/verify`, {
      decision: "approve",
    });
    expect((await give()).body.code).toBe("already_owned");
    expect((await tax()).access).toMatchObject([{ source: "purchase" }]);
    // Removed and given again: open, through the gift only.
    await remove("sopheak.chan@example.com:TAX2601-101");
    const { access } = (await give()).body;
    expect((await tax()).access).toMatchObject([{ source: "grant" }]);
    await remove(access.id);
    expect(await tax()).toMatchObject({ access: [], locked: "revoked" });
  }, 20_000);
});
