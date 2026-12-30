import { expect, it } from "vitest";

import { courses } from "@/features/catalog/data";

import { seedAdminRegistrations } from "../admin-registrations";
import { membershipSeed } from "./memberships";
import { seedPayments } from "./payments-seed";

const settled = ["paid", "partially_refunded"];

it("has one paid payment for every confirmed seat in a paid course", () => {
  const seats = seedAdminRegistrations.filter(
    (r) => r.status === "confirmed" && courses.find((c) => c.code === r.courseCode)!.fee > 0,
  );
  expect(seats.length).toBeGreaterThan(0);
  for (const { reference } of seats)
    expect(
      seedPayments.filter(
        (p) => settled.includes(p.status) && p.enrollments.some((e) => e.reference === reference),
      ),
      reference,
    ).toHaveLength(1);
});

it("has the same months as the Memberships page, each once", () => {
  const key = (id: string, at: string, cents: number, status: string) =>
    [id, at.slice(0, 10), cents, status].join(" ");
  const months = membershipSeed.flatMap((m) =>
    m.payments.map((p) => key(m.id, p.at, p.amountCents, p.status)),
  );
  const paid = seedPayments
    .filter((p) => p.type === "membership")
    .map((p) => key(p.reference, p.createdAt, p.amountCents, p.status));
  expect(paid.toSorted()).toEqual(months.toSorted());
  expect(new Set(seedPayments.map((p) => p.id)).size).toBe(seedPayments.length);
});
