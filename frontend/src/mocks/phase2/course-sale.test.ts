import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { CourseSale, StudioCourseDetail } from "@/features/admin/online-courses/api";
import type { CheckoutOrder } from "@/features/checkout/api";
import type { Library, OnlineCourse } from "@/features/learning/api";
import type { CoursePrice } from "@/lib/api/phase2";
import type { StaffRole } from "@/lib/auth/permissions";

import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

// TAX2601-101 is in review in the sample data, so every save here is also one during a review.
const CODE = "TAX2601-101";
const MINE = `/me/online-courses/${CODE}`;
const sale: CourseSale = {
  priceCents: 4550,
  accessPeriod: { count: 3, unit: "month" },
  passEligible: true,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-28T10:00:00+07:00") });
  stubStores();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const save = (body: unknown, as: StaffRole = "admin") =>
  callApi<{ course: StudioCourseDetail; errors?: Record<string, string> }>(
    as,
    "PUT",
    `/online-courses/${CODE}/sale`,
    body,
  );
const as = <T>(name: string, method: string, path: string) =>
  callApi<T>("student", method, path, undefined, {
    cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
  });
const order = async () =>
  (await as<{ payToken: string }>("empty", "POST", `${MINE}/order`)).body.payToken;
const pay = (payToken: string) => callApi(null, "POST", "/payments", { payToken, method: "khqr" });
const look = async (payToken: string) =>
  (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/${payToken}`)).body.order;
const course = async (name: string) => (await as<OnlineCourse>(name, "GET", MINE)).body;

it("lets only the Administrator set the price, and leaves the draft alone", async () => {
  for (const role of ["trainer", "coordinator", "finance"] as const)
    expect((await save(sale, role)).status).toBe(403);
  const path = `/online-courses/${CODE}`;
  const read = async (role: StaffRole) =>
    (await callApi<{ course: StudioCourseDetail }>(role, "GET", path)).body.course;
  expect((await read("coordinator")).canEditSale).toBe(false);
  const before = await read("admin");
  expect(before).toMatchObject({ canEditSale: true, state: "in_review" });
  const { status, body } = await save(sale);
  expect(status).toBe(200);
  expect(body.course).toEqual({ ...before, sale: { ...before.sale, ...sale } });
});

it("refuses a wrong price or period", async () => {
  for (const priceCents of [0, -1, 10.5, 1_000_001, "24"])
    expect((await save({ ...sale, priceCents })).body.errors).toEqual({
      priceCents: "priceInvalid",
    });
  for (const accessPeriod of [
    { count: 0, unit: "month" },
    { count: 37, unit: "month" },
    { count: 1096, unit: "day" },
  ])
    expect((await save({ ...sale, accessPeriod })).body.errors).toEqual({
      "accessPeriod.count": "countInvalid",
    });
});

it("writes a change to the audit log once", async () => {
  await save(sale);
  const entries = await auditStore.read();
  expect(entries[0]).toMatchObject({
    action: "online_course.sale_changed",
    objectId: CODE,
    changes: expect.arrayContaining([
      { field: "priceCents", from: 2200, to: 4550 },
      { field: "accessPeriod", from: "6 months", to: "3 months" },
    ]),
  });
  await save(sale);
  expect(await auditStore.read()).toHaveLength(entries.length);
});

it("shows the new price to students and in the public catalog", async () => {
  await save(sale);
  expect(await course("empty")).toMatchObject(sale);
  const list = await callApi<{ courses: CoursePrice[] }>(
    null,
    "GET",
    "/courses?format=online_video",
  );
  const listed = list.body.courses.find((c) => c.code === CODE);
  // Not in the list while the LMS flag is off.
  if (listed) expect(listed.priceCents).toBe(4550);
});

it("keeps what a buyer paid for when the period changes later", async () => {
  const token = await order();
  await pay(token);
  await save(sale);
  // The payment had started, so the student gets the same order on the old terms.
  expect(await order()).toBe(token);
  vi.setSystemTime(Date.now() + 11_000);
  expect(await look(token)).toMatchObject({
    paymentStatus: "paid",
    quote: { totalCents: 2200 },
    accessPeriod: { count: 6, unit: "month" },
  });
  expect((await course("empty")).access).toEqual([
    { source: "purchase", expiresAt: "2027-06-28T03:00:11.000Z" },
  ]);
});

it("replaces an order nobody started to pay, also when only the period changed", async () => {
  const token = await order();
  await save({ ...sale, priceCents: 2200 });
  const next = await order();
  expect(next).not.toBe(token);
  expect((await look(next)).accessPeriod).toEqual(sale.accessPeriod);
});

it("closes a course that left the pass for people who only have the pass", async () => {
  await save(sale);
  const library = async () => (await as<Library>("newpass", "GET", "/me/online-courses")).body;
  const before = (await library()).pass!.courseCount;
  expect((await course("newpass")).access).toEqual([{ source: "pass", expiresAt: null }]);
  await save({ ...sale, passEligible: false });
  expect((await course("newpass")).access).toEqual([]);
  expect((await library()).pass!.courseCount).toBe(before - 1);
  const { syllabus } = await course("newpass");
  const lesson = syllabus[0]!.steps[1]!.id;
  expect((await as("newpass", "GET", `${MINE}/lessons/${lesson}`)).status).toBe(403);
});

it("says that a started course left the pass, not that the pass ended", async () => {
  const HR = "HR2601-201";
  const set = (passEligible: boolean) =>
    callApi("admin", "PUT", `/online-courses/${HR}/sale`, { ...sale, passEligible });
  await set(false);
  const { body } = await as<OnlineCourse>("nhem.dalin", "GET", `/me/online-courses/${HR}`);
  expect(body).toMatchObject({ access: [], locked: "not_in_pass" });
  // Renewing would not open it, so this must not read as an ended pass either.
  const ended = await as<OnlineCourse>("passended", "GET", `/me/online-courses/${HR}`);
  expect(ended.body.locked).toBe("not_in_pass");
  await set(true);
  const again = await as<OnlineCourse>("nhem.dalin", "GET", `/me/online-courses/${HR}`);
  expect(again.body.locked).toBeNull();
});
