import { describe, expect, it } from "vitest";

import type { AdminPaymentDetail } from "@/lib/api/phase2";

import { compareWithProvider, parseProviderCsv } from "./compare";
import { buildFinanceReport, buildOnlineIncome, parseFinanceFilters } from "./report";

const payment = (over: Partial<AdminPaymentDetail>) =>
  ({
    id: "pay-1",
    type: "enrollment",
    method: "khqr",
    status: "paid",
    title: "AI course",
    courseCode: "AI2601-101",
    amountCents: 4000,
    paidAt: "2026-11-30T17:30:00Z", // 1 December in Cambodia
    providerReference: "REF-1",
    quote: { lines: [], discounts: [] },
    refunds: [],
    ...over,
  }) as AdminPaymentDetail;

const refund = (amountCents: number, createdAt: string) =>
  ({ amountCents, createdAt, method: "provider" }) as AdminPaymentDetail["refunds"][number];

describe("buildFinanceReport", () => {
  const payments = [
    payment({
      status: "partially_refunded",
      refunds: [refund(1000, "2027-01-02T03:00:00Z")],
      quote: {
        lines: [],
        discounts: [
          { source: "member", promotionId: null, name: "Member", amountCents: 400, applied: true },
          { source: "fifty_off", promotionId: "p1", name: "Half", amountCents: 9, applied: false },
        ],
      } as unknown as AdminPaymentDetail["quote"],
    }),
    payment({
      id: "pay-2",
      status: "pending",
      paidAt: null,
      amountCents: 2500,
      method: "bank_transfer",
    }),
  ];
  const report = (query: string) =>
    buildFinanceReport(payments, parseFinanceFilters(new URLSearchParams(query)));

  it("counts gross on the paid day and refunds on the refund day, Cambodia time", () => {
    const all = report("");
    expect(all.byPeriod).toEqual([
      { period: "2026-12", grossCents: 4000, refundedCents: 0, netCents: 4000 },
      { period: "2027-01", grossCents: 0, refundedCents: 1000, netCents: -1000 },
    ]);
    expect(all.summary).toMatchObject({ netCents: 3000, paidCount: 1, refundCount: 1 });
    expect(all.summary.discountCents).toBe(400);
    expect(all.byDiscount).toHaveLength(1);
    expect(report("from=2026-12-01&to=2026-12-31").summary.netCents).toBe(4000);
    expect(report("to=2026-11-30").summary.grossCents).toBe(0);
  });

  it("keeps pending money outside the date range and applies the other filters", () => {
    expect(report("from=2030-01-01").summary).toMatchObject({
      pendingCents: 2500,
      pendingCount: 1,
    });
    expect(report("method=khqr").summary.pendingCount).toBe(0);
    expect(report("category=LAW").byCourse).toEqual([]);
    expect(report("category=AI").byCourse[0]).toMatchObject({ category: "AI", netCents: 3000 });
  });
});

describe("provider report", () => {
  const header = "provider_reference,amount,currency,date";

  it("names the first bad row", () => {
    expect(parseProviderCsv("reference,amount")).toEqual({ badRow: 1 });
    expect(
      parseProviderCsv(`${header}\nREF-1,40.00,USD,2026-12-01\nREF-2,4O,USD,2026-12-01`),
    ).toEqual({ badRow: 3 });
  });

  it("rejects an impossible day", () => {
    expect(parseProviderCsv(`${header}\nREF-1,40.00,USD,2026-11-31`)).toEqual({ badRow: 2 });
  });

  it("handles refunds, period edges, unpaid references and other currencies", () => {
    const parsed = parseProviderCsv(
      [
        header,
        "REF-1,40.00,USD,2026-12-01",
        "REF-1,-10.00,USD,2026-12-03",
        "EDGE,40.00,USD,2026-12-01",
        "REVIEW,20.00,USD,2026-12-18",
        "KHR,164000,KHR,2026-12-05",
        "OLD,5.00,USD,2025-12-05",
      ].join("\n"),
    );
    if (!("rows" in parsed)) throw new Error("bad csv");
    const manual = { ...refund(500, "2026-12-04T03:00:00Z"), method: "manual" as const };
    const result = compareWithProvider(
      [
        payment({ refunds: [refund(1000, "2026-12-03T03:00:00Z"), manual] }),
        // 30 November 23:59 in Cambodia, dated 1 December by the provider.
        payment({ id: "edge", providerReference: "EDGE", paidAt: "2026-11-30T16:59:00Z" }),
        // Outside the period and not in the file: not required.
        payment({ id: "nov", providerReference: "NOV", paidAt: "2026-11-30T16:59:00Z" }),
        payment({ id: "review", providerReference: "REVIEW", paidAt: null }),
        payment({ id: "khr", providerReference: "KHR", paidAt: null }),
      ],
      parsed.rows,
      "2026-12-01",
      "2026-12-31",
    );
    expect(result.matchedCount).toBe(2);
    expect(
      result.found.map((m) => [m.providerReference, m.kind, m.paymentId, m.providerAmountCents]),
    ).toEqual([
      ["REVIEW", "amount_differs", "review", 2000],
      ["KHR", "amount_differs", "khr", null],
      ["OLD", "missing_here", null, 500],
    ]);
    expect(result).toMatchObject({ ourTotalCents: 7000, providerTotalCents: 9500 });
  });

  it("matches, and reports each kind of mismatch", () => {
    const parsed = parseProviderCsv(
      `\uFEFF${header}\r\nREF-1,40.00,USD,2026-12-01\r\nREF-2,39,USD,2026-12-01\r\nREF-9,5.50,USD,2026-12-02\r\n`,
    );
    if (!("rows" in parsed)) throw new Error("bad csv");
    const result = compareWithProvider(
      [
        payment({}),
        payment({ id: "pay-2", providerReference: "REF-2" }),
        payment({ id: "pay-3", providerReference: "REF-3" }),
      ],
      parsed.rows,
      "2026-12-01",
      "2026-12-31",
    );
    expect(result.matchedCount).toBe(1);
    expect(result.found.map((m) => [m.providerReference, m.kind])).toEqual([
      ["REF-2", "amount_differs"],
      ["REF-3", "missing_at_provider"],
      ["REF-9", "missing_here"],
    ]);
    expect(result).toMatchObject({ ourTotalCents: 12000, providerTotalCents: 8450 });
  });
});

describe("buildOnlineIncome", () => {
  const filters = parseFinanceFilters(new URLSearchParams());

  it("splits the shares of net to 100", () => {
    const income = buildOnlineIncome(
      [
        payment({ type: "online_course", amountCents: 1000 }),
        payment({ id: "pay-2", type: "learning_pass", courseCode: null, amountCents: 2000 }),
        payment({ id: "pay-3" }),
      ],
      filters,
    );
    expect(income.single).toMatchObject({ sold: 1, netCents: 1000, sharePercent: 33 });
    expect(income.pass).toMatchObject({ sold: 1, netCents: 2000, sharePercent: 67 });
  });

  it("has no share when the net is not positive", () => {
    const income = buildOnlineIncome(
      [payment({ type: "online_course", refunds: [refund(4000, "2026-12-02T03:00:00Z")] })],
      filters,
    );
    expect(income.single.sharePercent).toBeNull();
    expect(income.pass.sharePercent).toBeNull();
    // Only the refund of an older pass falls in these dates.
    const december = buildOnlineIncome(
      [
        payment({ type: "online_course", amountCents: 9000, paidAt: "2026-12-05T03:00:00Z" }),
        payment({
          id: "pay-2",
          type: "learning_pass",
          paidAt: "2026-11-05T03:00:00Z",
          refunds: [refund(1000, "2026-12-02T03:00:00Z")],
        }),
      ],
      { ...filters, from: "2026-12-01", to: "2026-12-31" },
    );
    expect(december.pass.netCents).toBe(-1000);
    expect(december.single.sharePercent).toBeNull();
  });
});
