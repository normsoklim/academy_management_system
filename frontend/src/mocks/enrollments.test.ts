import { getResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EnrollmentResult } from "@/lib/api/client";
import type { AdminPaymentDetail } from "@/lib/api/phase2";
import { features } from "@/lib/features";

import { handlers } from "./handlers";
import { loadBatches, releasePayments } from "./phase2/batches-store";
import { openOrder, ordersStore, paymentsStore } from "./phase2/checkout-store";
import { promotionsStore, readPromotions } from "./phase2/promotions";
import { stubStores } from "./phase2/test-api";
import { readRegistrations, writeRegistrations } from "./registrations-store";

const MEMBER = "nhem.dalin@example.com";
type Body = EnrollmentResult & { code?: string };
async function api<T = Body>(method: string, path: string, body?: object, cookie = "") {
  const response = await getResponse(
    handlers,
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: body && JSON.stringify(body),
    }),
    { baseUrl: "http://localhost" },
  );
  return { status: response!.status, body: (await response!.json()) as T };
}
const signedIn = (email: string) => `aa_access=1; aa_refresh=${encodeURIComponent(email)}`;
const expired = (email: string) => `aa_refresh=${encodeURIComponent(email)}`;
const person = {
  name: "Guest Person",
  email: "guest@example.com",
  phone: "012-000-300",
  organization: "",
  position: "",
};
const enroll = (extra: object = {}, cookie = "") =>
  api(
    "POST",
    "/enrollments",
    { ...person, courseCode: "HR2701-101", locale: "en", ...extra },
    cookie,
  );
const FREE = { freeCourseCode: "IT2701-101" };
const setStatus = (reference: string, status: string) =>
  api("PATCH", `/enrollments/${reference}`, { status }, signedIn("admin@example.com"));
const statusOf = async (reference: string) =>
  (await readRegistrations()).find((r) => r.reference === reference)?.status;
const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);
async function pay(payToken: string) {
  await api("POST", "/payments", { payToken, method: "khqr" });
  wait(11);
  await api("GET", `/pay/${payToken}`);
}
const paymentOf = async (reference: string) =>
  (await paymentsStore.read()).find((p) => p.reference === reference)!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T10:00:00+07:00") });
  stubStores();
  features.payments = true;
  features.trainerPortal = true;
});
afterEach(() => {
  features.payments = false;
  features.trainerPortal = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("enrolling", () => {
  it("asks an expired session to renew instead of pricing a member as a guest", async () => {
    const quote = { kind: "enrollment", courseCode: "HR2701-101" };
    const group = { courseCode: "HR2701-101" };
    for (const [path, body] of [
      ["/enrollments", { ...person, courseCode: "HR2701-101" }],
      ["/pricing/quote", quote],
      ["/group-registrations", group],
    ] as const)
      expect((await api("POST", path, body, expired(MEMBER))).status).toBe(401);
    expect((await api("GET", "/courses/HR2701-101", undefined, expired(MEMBER))).status).toBe(401);
    const { body } = await enroll({ email: MEMBER }, signedIn(MEMBER));
    expect(body.quote?.isMember).toBe(true);
    expect(body).toMatchObject({ status: "pending", paymentStatus: "pending" });
  });

  it("registers a free seat, and refuses one that is gone or already taken", async () => {
    const { status, body } = await enroll(FREE);
    expect(status).toBe(201);
    expect(body.freeReference).toBeTruthy();
    // Same person, other letter case.
    const again = await enroll({ ...FREE, email: "Guest@Example.com" });
    expect(again.body.code).toBe("free_course_unavailable");
    await promotionsStore.write(
      (await promotionsStore.read()).map((p) => ({ ...p, enabled: false })),
    );
    const ended = await enroll({ ...FREE, email: "other@example.com" });
    expect(ended).toMatchObject({ status: 409, body: { code: "free_course_unavailable" } });
  });

  it("counts a use when the order is made and gives it back when it closes unpaid", async () => {
    const all = await promotionsStore.read();
    const used = all.find((p) => p.id === "prm-006")!.usedCount;
    await promotionsStore.write(
      all.map((p) => (p.id === "prm-006" ? { ...p, maxUses: used + 1 } : p)),
    );
    expect((await enroll(FREE)).status).toBe(201);
    expect((await readPromotions()).find((p) => p.id === "prm-006")!.usedCount).toBe(used + 1);
    const second = { ...FREE, email: "second@example.com" };
    expect((await enroll(second)).body.code).toBe("free_course_unavailable");
    wait(31 * 60);
    expect((await enroll(second)).status).toBe(201);
  });

  it("never sells the last seat twice", async () => {
    const people = Array.from({ length: 40 }, (_, i) => enroll({ email: `p${i}@example.com` }));
    const answers = await Promise.all(people);
    const taken = answers.filter((a) => a.status === 201);
    const { registrations, courses } = await loadBatches();
    const capacity = courses.find((c) => c.code === "HR2701-101")!.capacity;
    expect(capacity).toBeLessThan(40);
    expect(taken.length).toBeLessThanOrEqual(capacity);
    expect(new Set(answers.filter((a) => a.status !== 201).map((a) => a.body.code))).toEqual(
      new Set(["course_full"]),
    );
    expect(new Set(registrations.map((r) => r.reference)).size).toBe(registrations.length);
  });
});

it("keeps counting a paid use after staff cancel the seat, and when the offer is edited", async () => {
  const count = async () => (await readPromotions()).find((p) => p.id === "prm-006")!.usedCount;
  const before = await count();
  const { reference, payToken } = (await enroll(FREE)).body;
  await pay(payToken!);
  await setStatus(reference, "cancelled");
  expect(await count()).toBe(before + 1);
  const offer = (await promotionsStore.read()).find((p) => p.id === "prm-006")!;
  const edited = await api<{ promotion: { usedCount: number } }>(
    "PATCH",
    "/promotions/prm-006",
    { ...offer, enabled: false },
    signedIn("admin@example.com"),
  );
  expect(edited.status).toBe(200);
  expect(edited.body.promotion.usedCount).toBe(before + 1);
});

describe("a group and a single student", () => {
  const group = (count: number, courseCode = "HR2701-101") =>
    api("POST", "/group-registrations", {
      courseCode,
      organizer: { ...person, email: "organizer@example.com" },
      attendees: Array.from({ length: count }, (_, i) => ({
        ...person,
        email: `member${i}@example.com`,
      })),
      attendeeCount: count,
      locale: "en",
    });

  it("gives the last seats to one of them", async () => {
    const course = "AI2701-201";
    const free = async () =>
      (await api<{ course: { seatsLeft: number } }>("GET", `/courses/${course}`)).body.course
        .seatsLeft;
    const all = await readRegistrations();
    const filler = Array.from({ length: (await free()) - 2 }, (_, i) => ({
      ...all[0]!,
      reference: `ENR-2026-0050${String(i).padStart(2, "0")}`,
      email: `filler${i}@example.com`,
      courseCode: course,
      status: "confirmed" as const,
    }));
    await writeRegistrations([...filler, ...all]);
    const answers = await Promise.all([group(2, course), enroll({ courseCode: course })]);
    expect(answers.map((a) => a.status).sort()).toEqual([201, 409]);
    expect(answers.find((a) => a.status === 409)!.body.code).toBe("course_full");
    expect(await free()).toBe(answers[0].status === 201 ? 0 : 1);
  });

  it("never shows an attendee the pay link", async () => {
    const attendee = "member0@example.com";
    const { payToken } = (await group(2)).body;
    expect(payToken).toBeTruthy();
    const mine = await api<{ enrollments: { courseCode: string; payToken: string | null }[] }>(
      "GET",
      "/me/enrollments",
      undefined,
      signedIn(attendee),
    );
    expect(mine.body.enrollments).toMatchObject([{ courseCode: "HR2701-101", payToken: null }]);
    const alone = await enroll({ email: attendee }, signedIn(attendee));
    const payments = await api("GET", "/payments", undefined, signedIn(attendee));
    expect(JSON.stringify([mine.body, alone.body, payments.body])).not.toContain(payToken);
  });
});

describe("changing a registration", () => {
  it("cancels the free seat with the paid one, and owes a refund once", async () => {
    const { reference, freeReference, payToken } = (await enroll(FREE)).body;
    await pay(payToken!);
    expect(await statusOf(freeReference!)).toBe("confirmed");
    expect((await setStatus(reference, "cancelled")).status).toBe(200);
    expect(await statusOf(reference)).toBe("cancelled");
    expect(await statusOf(freeReference!)).toBe("cancelled");
    expect((await paymentOf(reference)).refundDue).toBe(true);
    // The free seat cannot come back before the paid one.
    expect((await setStatus(freeReference!, "confirmed")).body.code).toBe("invalid_status");
    expect((await setStatus(reference, "confirmed")).status).toBe(200);
    expect((await setStatus(freeReference!, "confirmed")).status).toBe(200);
    await loadBatches();
    expect(await statusOf(freeReference!)).toBe("confirmed");
  });

  it("owes no refund after a paid seat cancelled by mistake is confirmed again", async () => {
    const { reference, payToken } = (await enroll()).body;
    await pay(payToken!);
    await setStatus(reference, "cancelled");
    expect((await paymentOf(reference)).refundDue).toBe(true);
    expect((await setStatus(reference, "confirmed")).status).toBe(200);
    const after = await paymentOf(reference);
    expect(after).toMatchObject({ refundDue: false, enrollments: [{ status: "confirmed" }] });
  });

  it("gives the last seat to one of two confirmed at the same time", async () => {
    const { registrations, courses } = await loadBatches();
    const { capacity } = courses.find((c) => c.code === "HR2701-101")!;
    const seat = (n: number, status: "confirmed" | "pending") => ({
      ...registrations[0]!,
      reference: `ENR-2026-0060${String(n).padStart(2, "0")}`,
      email: `s${n}@example.com`,
      courseCode: "HR2701-101",
      status,
    });
    const others = registrations.filter((r) => r.courseCode !== "HR2701-101");
    const full = Array.from({ length: capacity - 1 }, (_, i) => seat(i, "confirmed"));
    const waiting = [seat(98, "pending"), seat(99, "pending")];
    await writeRegistrations([...waiting, ...full, ...others]);
    const answers = await Promise.all(waiting.map((r) => setStatus(r.reference, "confirmed")));
    expect(answers.map((a) => a.status).sort()).toEqual([200, 409]);
    expect(answers.find((a) => a.status === 409)!.body.code).toBe("course_full");
  });

  it("owes nothing when only the free seat is cancelled", async () => {
    const { reference, freeReference, payToken } = (await enroll(FREE)).body;
    await setStatus(freeReference!, "cancelled");
    await pay(payToken!);
    expect((await paymentOf(reference)).refundDue).toBe(false);
    expect(await statusOf(freeReference!)).toBe("cancelled");
  });

  it("keeps what an ended hold changed while another one is confirmed", async () => {
    const unpaid = (await enroll()).body.reference;
    const all = await readRegistrations();
    const waiting = { ...all[0]!, reference: "ENR-2026-008888", email: "waiting@example.com" };
    await writeRegistrations([waiting, ...all]);
    wait(31 * 60);
    expect((await setStatus(waiting.reference, "confirmed")).status).toBe(200);
    expect(await statusOf(waiting.reference)).toBe("confirmed");
    expect(await statusOf(unpaid)).toBe("cancelled");
  });
});

describe("refunds of a paid group", () => {
  async function paidGroup() {
    const all = await readRegistrations();
    const seats = [1, 2, 3].map((n) => ({
      ...all[0]!,
      reference: `ENR-2026-00770${n}`,
      email: `g${n}@example.com`,
      courseCode: "HR2701-101",
      status: "pending" as const,
    }));
    await writeRegistrations([...seats, ...all]);
    const { quote } = (await enroll()).body;
    const order = await openOrder({
      ...(await ordersStore.read())[0]!,
      payToken: "group",
      type: "group",
      reference: "GRP-2026-007777",
      quote: { ...quote!, totalCents: 10000 },
      enrollments: seats.map((s) => ({ reference: s.reference, name: s.name })),
    });
    await pay(order.payToken);
    return seats.map((s) => s.reference);
  }
  const payment = (): Promise<AdminPaymentDetail> => paymentOf("GRP-2026-007777");

  it("owes only the cancelled share", async () => {
    const [first, second, third] = await paidGroup();
    await setStatus(first!, "cancelled");
    expect(await payment()).toMatchObject({ policyRefundCents: 3333, refundDue: true });
    await setStatus(second!, "cancelled");
    await setStatus(third!, "cancelled");
    expect((await payment()).policyRefundCents).toBe(10000);
    for (const seat of [first, second, third]) await setStatus(seat!, "confirmed");
    expect(await payment()).toMatchObject({ policyRefundCents: 10000, refundDue: false });
  });

  it("keeps an attendee who moved before the batch was cancelled", async () => {
    const [first, second, moved] = await paidGroup();
    await releasePayments(new Set([first!, second!]), "HR2701-101");
    const after = await payment();
    expect(after.enrollments.map((e) => e.status)).toEqual(["cancelled", "cancelled", "confirmed"]);
    expect(after.policyRefundCents).toBe(6667);
    expect(await statusOf(moved!)).toBe("confirmed");
  });
});
