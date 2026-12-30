import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { MyPaymentsPage } from "@/features/account/payments";
import type { Membership } from "@/features/membership/api";

import { callApi, stubStores } from "./test-api";

const list = async (query = "") =>
  (await callApi<MyPaymentsPage>("student", "GET", `/payments${query}`)).body;
const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T10:00:00+07:00"));
  stubStores();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("lists the student's own course payments with their documents, newest first", async () => {
  const { payments, total } = await list();
  expect(total).toBeGreaterThan(1);
  expect(payments.map((p) => p.createdAt)).toEqual(
    payments.map((p) => p.createdAt).toSorted((a, b) => Date.parse(b) - Date.parse(a)),
  );
  const refunded = payments.find((p) => p.status === "refunded")!;
  expect(refunded.documents.map((d) => d.kind)).toEqual(["invoice", "receipt", "credit_note"]);
  expect((await list("?type=group")).total).toBe(0);
  expect((await list("?page=2&pageSize=1")).payments).toEqual([payments[1]]);
});

it("offers the pay link until the money arrives, without opening the checkout again", async () => {
  const { membership } = (
    await callApi<{ membership: Membership }>("student", "POST", "/memberships/purchase", {})
  ).body;
  await callApi(null, "POST", "/payments", { payToken: membership.payToken, method: "khqr" });
  const newest = async () => (await list("?type=membership")).payments[0];
  expect(await newest()).toMatchObject({ status: "pending", payToken: membership.payToken });
  wait(11);
  expect(await newest()).toMatchObject({ status: "paid", payToken: null });
  expect((await list("?type=membership")).total).toBe(1);
});
