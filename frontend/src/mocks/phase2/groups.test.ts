import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminGroupRegistration, GroupDetailData } from "@/features/admin/groups/api";
import type { MyPayment } from "@/features/account/payments";
import type { CheckoutOrder } from "@/features/checkout/api";
import type { GroupResult } from "@/features/group-registration/api";
import { features } from "@/lib/features";
import type { AdminPayment, CoursePrice } from "@/lib/api/phase2";

import { readRegistrations } from "../registrations-store";
import { releasePayments, loadBatches } from "./batches-store";
import { setEnrollment } from "./checkout-store";
import { groupStore } from "./groups";
import { promotionsStore } from "./promotions";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

const BASE = "/group-registrations";
const path = (n: number) => `${BASE}/GRP-2026-00000${n}`;
type Body = { code?: string; seatsLeft?: number; emails?: string[]; errors?: object };
const HOUR = 3_600_000;
const reject = (id: string, reason: string) =>
  callApi<Body & { groupRegistration: AdminGroupRegistration }>(
    "admin",
    "POST",
    `${BASE}/${id}/reject`,
    { reason },
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T09:00:00+07:00") });
  stubStores();
  // The public course answer shows live seats only with the trainer portal on.
  features.trainerPortal = true;
});
afterEach(() => {
  features.trainerPortal = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("group registration mock", () => {
  it("lets only the Administrator in", async () => {
    const calls = [
      ["GET", BASE],
      ["GET", path(1)],
      ["POST", `${path(1)}/reject`],
    ] as const;
    for (const [method, url] of calls) {
      for (const role of ["trainer", "coordinator", "finance", "student"] as const) {
        expect((await callApi(role, method, url)).status).toBe(403);
      }
      expect((await callApi(null, method, url)).status).toBe(401);
    }
  });

  it("lists newest first with status counts and filters", async () => {
    type List = {
      groupRegistrations: AdminGroupRegistration[];
      statusCounts: Record<string, number>;
    };
    const list = async (query = "") => (await callApi<List>("admin", "GET", BASE + query)).body;
    const ids = (body: List) => body.groupRegistrations.map((g) => Number(g.id.slice(-1)));
    expect(ids(await list())).toEqual([3, 4, 2, 1, 5, 6, 7, 8, 9]);
    const quotes = await list("?status=quote_requested");
    expect(quotes.groupRegistrations).toMatchObject([
      { attendeeCount: 30, totalCents: null },
      { attendeeCount: 24, totalCents: null },
    ]);
    expect(quotes.statusCounts).toEqual({
      quote_requested: 2,
      awaiting_payment: 1,
      paid: 3,
      rejected: 1,
      expired: 2,
    });
    const inCourse = await list("?course=TAX2701-101");
    expect(ids(inCourse)).toEqual([4]);
    expect(inCourse.statusCounts).toMatchObject({ quote_requested: 1, paid: 0 });
  });

  it("rejects only quote requests, with a reason, and writes the audit log", async () => {
    const quote = "GRP-2026-000005";
    expect((await reject(quote, " ")).body.errors).toEqual({ reason: "reasonRequired" });
    expect((await reject(quote, "x".repeat(501))).body.errors).toEqual({ reason: "reasonTooLong" });
    const { body } = await reject(quote, "No dates suit");
    expect(body.groupRegistration).toMatchObject({
      status: "rejected",
      reason: "No dates suit",
      decidedBy: { id: "usr-admin" },
    });
    expect((await auditStore.read())[0]).toMatchObject({
      action: "group_registration.rejected",
      objectId: quote,
    });
    const { id } = (await register(form(2))).body;
    for (const other of [quote, "GRP-2026-000006", "GRP-2026-000007", id])
      expect(await reject(other, "Late")).toMatchObject({
        status: 409,
        body: { code: "invalid_status" },
      });
  });
});

const people = (count: number, prefix = "attendee") =>
  Array.from({ length: count }, (_, i) => ({
    name: `Attendee ${i + 1}`,
    email: `${prefix}${i + 1}@example.com`,
    phone: "012-000-200",
    organization: "",
    position: "",
  }));
const form = (count: number, courseCode = "TAX2701-101", prefix?: string) => ({
  courseCode,
  organizer: {
    name: "Organizer",
    email: "student@example.com",
    phone: "012-000-201",
    organization: "",
  },
  attendees: people(count, prefix),
  attendeeCount: count,
  locale: "en",
});
const register = (body: unknown, as: "student" | "admin" | null = null) =>
  callApi<GroupResult & Body>(as, "POST", "/group-registrations", body);
const detail = async (id: string) =>
  (await callApi<GroupDetailData>("admin", "GET", `${BASE}/${id}`)).body;
const checkout = async (id: string) =>
  (await callApi<{ order: CheckoutOrder }>(null, "GET", `/pay/demo-${id}`)).body.order;
const startPay = (id: string, method = "khqr") =>
  callApi<{ order: CheckoutOrder }>(null, "POST", "/payments", {
    payToken: `demo-${id}`,
    method,
  });
const publicSeats = async () =>
  (
    await callApi<{ course: CoursePrice & { seatsLeft: number } }>(
      null,
      "GET",
      "/courses/TAX2701-101",
    )
  ).body.course.seatsLeft;
const statuses = async (id: string) => {
  const refs = (await detail(id)).attendees.map((a) => a.reference);
  return (await readRegistrations()).filter((r) => refs.includes(r.reference)).map((r) => r.status);
};
const registered = async (count = 3) => {
  const { status, body } = await register(form(count));
  expect(status).toBe(201);
  return body.id;
};

describe("public group registration", () => {
  it.each([
    [2, 5],
    [4, 5],
    [5, 10],
    [9, 10],
    [10, 15],
    [19, 15],
  ])("prices %i attendees at %i percent off", async (count, percent) => {
    const { status, body } = await register(form(count));
    expect(status).toBe(201);
    expect(body.status).toBe("awaiting_payment");
    const subtotal = 3500 * count;
    expect(body.quote?.totalCents).toBe(subtotal - Math.round((subtotal * percent) / 100));
    expect((await detail(body.id)).groupRegistration.totalCents).toBe(body.quote?.totalCents);
  });

  it("takes a quote request from 20, holds nothing and lists it first", async () => {
    const before = await publicSeats();
    const { body } = await register({ ...form(20), attendees: [] });
    expect(body).toEqual({
      id: "GRP-2026-000010",
      status: "quote_requested",
      quote: null,
      holdUntil: null,
      payToken: null,
    });
    const enrollments = (await readRegistrations()).length;
    // With names too: still no seats.
    expect((await register(form(20))).body.status).toBe("quote_requested");
    expect((await readRegistrations()).length).toBe(enrollments);
    expect(await publicSeats()).toBe(before);
    const list = await callApi<{ groupRegistrations: AdminGroupRegistration[] }>(
      "admin",
      "GET",
      BASE,
    );
    expect(list.body.groupRegistrations.slice(0, 2).map((g) => g.id)).toContain(body.id);
  });

  it("validates with full field paths", async () => {
    const bad = form(3);
    bad.attendees[2]!.email = "nope";
    expect((await register(bad)).body.errors).toEqual({ "attendees.2.email": "emailInvalid" });
    const twice = form(3);
    twice.attendees[2]!.email = "Attendee1@example.com";
    expect((await register(twice)).body.errors).toEqual({
      "attendees.2.email": "attendeeEmailDuplicate",
    });
  });

  it("refuses staff, unknown, closed and full courses", async () => {
    expect((await register(form(2), "admin")).status).toBe(403);
    expect((await register(form(2, "NOPE"))).body.code).toBe("course_not_found");
    expect((await register(form(2, "AI2601-101"))).body.code).toBe("registration_closed");
    expect((await register(form(2, "LAW2702-301"))).body).toEqual({
      code: "course_full",
      seatsLeft: 0,
    });
  });

  it("answers with the hold and the pay link, decided by nobody", async () => {
    const { body } = await register(form(3));
    expect(body.payToken).toBe(`demo-${body.id}`);
    expect(Date.parse(body.holdUntil!) - Date.now()).toBe(HOUR / 2);
    const { groupRegistration, attendees } = await detail(body.id);
    expect(groupRegistration).toMatchObject({
      status: "awaiting_payment",
      decidedAt: null,
      decidedBy: null,
    });
    expect(attendees.every((a) => a.reference)).toBe(true);
    expect(await statuses(body.id)).toEqual(["pending", "pending", "pending"]);
  });

  it("names the attendees who are already enrolled, and creates nothing", async () => {
    const before = (await readRegistrations()).length;
    const input = form(3, "TAX2702-201");
    // Same person, other letter case.
    input.attendees[1]!.email = "Vuthy.Tep@example.com";
    expect(await register(input)).toMatchObject({
      status: 409,
      body: { code: "already_enrolled", emails: ["Vuthy.Tep@example.com"] },
    });
    expect((await readRegistrations()).length).toBe(before);
    expect((await groupStore.read()).length).toBe(9);
  });

  it("refuses a group larger than the free seats", async () => {
    const { seatsLeft } = await detail("GRP-2026-000002");
    expect(seatsLeft).toBeLessThan(19);
    expect((await register(form(seatsLeft + 1, "TAX2702-201"))).body).toEqual({
      code: "course_full",
      seatsLeft,
    });
    expect((await register(form(seatsLeft, "TAX2702-201"))).status).toBe(201);
  });

  it("gives the last seats to one of two groups, never part of a group", async () => {
    const { seatsLeft } = await detail("GRP-2026-000002");
    const answers = await Promise.all(
      ["a", "b"].map((prefix) => register(form(seatsLeft - 1, "TAX2702-201", prefix))),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([201, 409]);
    expect(answers.find((a) => a.status === 409)!.body).toEqual({
      code: "course_full",
      seatsLeft: 1,
    });
    const won = answers.find((a) => a.status === 201)!.body.id;
    expect(await statuses(won)).toHaveLength(seatsLeft - 1);
    expect((await detail(won)).seatsLeft).toBe(1);
  });

  it("makes one group of the same form sent twice", async () => {
    const before = (await readRegistrations()).length;
    const answers = await Promise.all([register(form(2)), register(form(2))]);
    expect(answers.map((a) => a.status).sort()).toEqual([201, 409]);
    expect(answers.find((a) => a.status === 409)!.body.code).toBe("already_enrolled");
    expect((await readRegistrations()).length).toBe(before + 2);
    expect((await groupStore.read()).length).toBe(10);
  });

  it("enrolls everyone straight away when nothing is due", async () => {
    await promotionsStore.write(
      (await promotionsStore.read()).map((p) =>
        p.type === "group"
          ? { ...p, tiers: [{ minAttendees: 2, maxAttendees: 19, percentOff: 100 }] }
          : p,
      ),
    );
    const { body } = await register(form(2));
    expect(body).toMatchObject({
      status: "paid",
      quote: { totalCents: 0 },
      holdUntil: null,
      payToken: null,
    });
    expect(await statuses(body.id)).toEqual(["confirmed", "confirmed"]);
    expect((await detail(body.id)).groupRegistration.status).toBe("paid");
  });
});

describe("paying for a group", () => {
  it("holds the seats, then confirms everyone by KHQR", async () => {
    const before = await publicSeats();
    const id = await registered();
    expect(await publicSeats()).toBe(before - 3);
    expect((await detail(id)).attendees.every((a) => !a.alreadyEnrolled)).toBe(true);
    const ids = (await readRegistrations()).map((r) => r.studentId);
    expect(new Set(ids.slice(0, 3)).size).toBe(3);

    await startPay(id);
    vi.setSystemTime(Date.now() + 11_000);
    expect((await checkout(id)).paymentStatus).toBe("paid");
    const done = await detail(id);
    expect(done.groupRegistration.status).toBe("paid");
    expect(done.paymentId).toMatch(/^PAY-/);
    expect(await statuses(id)).toEqual(["confirmed", "confirmed", "confirmed"]);
  });

  it("shows the payment to the organizer only", async () => {
    const listed = async (id: string) =>
      (await callApi<{ payments: MyPayment[] }>("student", "GET", "/payments")).body.payments.some(
        (p) => p.reference === id,
      );
    const own = await registered();
    await startPay(own);
    expect(await listed(own)).toBe(true);

    // Here the signed-in student is only an attendee.
    const input = form(2, "HR2701-101");
    input.organizer.email = "organizer@example.com";
    input.attendees[0]!.email = "student@example.com";
    const { id } = (await register(input)).body;
    await startPay(id);
    expect(await listed(id)).toBe(false);
  });

  it("releases every seat when the hold ends, so the group can register again", async () => {
    const before = await publicSeats();
    const id = await registered();
    vi.setSystemTime(Date.now() + HOUR / 2 + 1000);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect(await publicSeats()).toBe(before);
    expect(await registered()).not.toBe(id);
  });

  it("keeps the seats for 48 hours from registration for a bank transfer", async () => {
    const id = await registered();
    const start = Date.now();
    vi.setSystemTime(start + 600_000);
    const { order } = (await startPay(id, "bank_transfer")).body;
    expect(Date.parse(order.payBy!) - start).toBe(48 * HOUR);
    vi.setSystemTime(start + 47 * HOUR);
    expect((await detail(id)).groupRegistration.status).toBe("awaiting_payment");
    vi.setSystemTime(start + 48 * HOUR + 1000);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
  });

  it("stays expired when the money arrives after the hold", async () => {
    const input = form(2);
    input.organizer.email = "late@example.com";
    const { id } = (await register(input)).body;
    await startPay(id, "bank_transfer");
    const end = Date.now() + 48 * HOUR;
    // Leaving the QR code ends it, but this payer still pays it, 10 seconds after it was made.
    vi.setSystemTime(end - 5000);
    await startPay(id);
    await startPay(id, "bank_transfer");
    vi.setSystemTime(end + 1000);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    vi.setSystemTime(end + 10_000);
    expect((await checkout(id)).paymentStatus).toBe("under_review");
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    // Finance accepting the money gives no seats back.
    const review = await callApi<{ payments: AdminPayment[] }>(
      "finance",
      "GET",
      `/payments?q=${id}&status=under_review`,
    );
    const paymentId = review.body.payments[0]!.id;
    const verified = await callApi("finance", "POST", `/payments/${paymentId}/verify`, {
      decision: "approve",
      reason: "Money received",
    });
    expect(verified.status).toBe(200);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled"]);
  });

  it("keeps the link open when one attendee is cancelled", async () => {
    const id = await registered();
    const reference = (await detail(id)).attendees[0]!.reference!;
    await setEnrollment(reference, "cancelled");
    await releasePayments(new Set([reference]));
    await loadBatches();
    expect((await checkout(id)).paymentStatus).toBe("pending");
    expect((await detail(id)).groupRegistration.status).toBe("awaiting_payment");
  });

  it("closes the link when the batch is cancelled and leaves quote requests", async () => {
    const id = await registered();
    const waiting = (await register({ ...form(20), attendees: [] })).body.id;
    const batch = (await loadBatches()).courses.find((c) => c.code === "TAX2701-101")!;
    const cancelled = await callApi("admin", "POST", `/batches/${batch.id}/status`, {
      status: "cancelled",
      reason: "No trainer",
    });
    expect(cancelled.status).toBe(200);
    expect((await checkout(id)).paymentStatus).toBe("expired");
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
    expect((await detail(waiting)).groupRegistration.status).toBe("quote_requested");
    expect((await register(form(2))).body.code).toBe("registration_closed");
  });

  it("expires the group when Finance rejects its transfer", async () => {
    const id = await registered();
    await startPay(id, "bank_transfer");
    await callApi(null, "POST", "/payments/transfer", {
      payToken: `demo-${id}`,
      transferReference: "DEMO-TRF-1",
    });
    expect((await detail(id)).groupRegistration.status).toBe("awaiting_payment");
    const found = await callApi<{ payments: AdminPayment[] }>(
      "finance",
      "GET",
      `/payments?q=${id}&status=pending_verification`,
    );
    const rejected = await callApi(
      "finance",
      "POST",
      `/payments/${found.body.payments[0]!.id}/verify`,
      { decision: "reject", reason: "No money arrived" },
    );
    expect(rejected.status).toBe(200);
    expect((await detail(id)).groupRegistration.status).toBe("expired");
    expect(await statuses(id)).toEqual(["cancelled", "cancelled", "cancelled"]);
  });
});
