import { COURSE_CATEGORIES, type CourseCategory } from "@/features/admin/courses/code";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import {
  PAYMENT_METHODS,
  PAYMENT_TYPES,
  type AdminPaymentDetail,
  type FinanceReport,
  type PaymentMethod,
  type PaymentType,
} from "@/lib/api/phase2";

import type { OnlineIncome } from "./api";

export const FINANCE_GROUP_BY = ["month", "day"] as const;

export type FinanceFilters = {
  from: string;
  to: string;
  category: CourseCategory | "";
  course: string;
  method: PaymentMethod | "";
  type: PaymentType | "";
  groupBy: (typeof FINANCE_GROUP_BY)[number];
};

const oneOf = <T extends string>(list: readonly T[], value: string | null) =>
  list.find((item) => item === value);

/** Unknown or malformed values are dropped, as the contract says. */
export function parseFinanceFilters(params: URLSearchParams): FinanceFilters {
  const day = (key: string) => {
    const value = params.get(key) ?? "";
    return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
  };
  return {
    from: day("from"),
    to: day("to"),
    category: oneOf(COURSE_CATEGORIES, params.get("category")) ?? "",
    course: params.get("course") ?? "",
    method: oneOf(PAYMENT_METHODS, params.get("method")) ?? "",
    type: oneOf(PAYMENT_TYPES, params.get("type")) ?? "",
    groupBy: oneOf(FINANCE_GROUP_BY, params.get("groupBy")) ?? "month",
  };
}

/** AI2601-101 is an AI course. */
const categoryOf = (courseCode: string | null) => /^[A-Z]+/.exec(courseCode ?? "")?.[0] ?? "";

type Money = { paidCount: number; grossCents: number; refundedCents: number; netCents: number };
const zero = (): Money => ({ paidCount: 0, grossCents: 0, refundedCents: 0, netCents: 0 });
type Move = { gross: number; refunded: number; paid: number };

function add<K>(map: Map<K, Money>, key: K, move: Move) {
  const row = map.get(key) ?? zero();
  row.paidCount += move.paid;
  row.grossCents += move.gross;
  row.refundedCents += move.refunded;
  row.netCents += move.gross - move.refunded;
  map.set(key, row);
}

/** Gross counts the paid date, refunds the refund date, both in Cambodia time. */
export function buildFinanceReport(
  payments: AdminPaymentDetail[],
  filters: FinanceFilters,
): FinanceReport {
  const inRange = (at: string) => {
    const day = cambodiaDay(at);
    return (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
  };
  const matching = payments.filter(
    (p) =>
      (!filters.category || categoryOf(p.courseCode) === filters.category) &&
      (!filters.course || p.courseCode === filters.course) &&
      (!filters.method || p.method === filters.method) &&
      (!filters.type || p.type === filters.type),
  );

  const total = new Map<"all", Money>();
  const periods = new Map<string, Money>();
  const courses = new Map<string, Money>();
  const titles = new Map<string, string>();
  const methods = new Map<PaymentMethod, Money>();
  const types = new Map<PaymentType, Money>();
  const discounts = new Map<string, FinanceReport["byDiscount"][number]>();
  let refundCount = 0;

  for (const p of matching) {
    const record = (at: string, move: Move) => {
      const day = cambodiaDay(at);
      add(total, "all", move);
      add(periods, filters.groupBy === "day" ? day : day.slice(0, 7), move);
      add(methods, p.method, move);
      add(types, p.type, move);
      if (p.courseCode) {
        add(courses, p.courseCode, move);
        const line = p.quote.lines.find((l) => l.courseCode === p.courseCode);
        titles.set(p.courseCode, line?.title ?? p.title);
      }
    };
    if (p.paidAt && inRange(p.paidAt)) {
      record(p.paidAt, { gross: p.amountCents, refunded: 0, paid: 1 });
      for (const d of p.quote.discounts.filter((d) => d.applied)) {
        const key = `${d.source}:${d.promotionId}`;
        const row = discounts.get(key) ?? {
          source: d.source,
          promotionId: d.promotionId,
          name: d.name,
          usedCount: 0,
          discountCents: 0,
        };
        row.usedCount += 1;
        row.discountCents += d.amountCents;
        discounts.set(key, row);
      }
    }
    for (const refund of p.refunds.filter((r) => inRange(r.createdAt))) {
      refundCount += 1;
      record(refund.createdAt, { gross: 0, refunded: refund.amountCents, paid: 0 });
    }
  }

  // Money still waiting is a snapshot of now, so the dates do not apply.
  const pending = matching.filter((p) =>
    ["pending", "pending_verification", "under_review"].includes(p.status),
  );
  const { paidCount, grossCents, refundedCents, netCents } = total.get("all") ?? zero();
  const byNet = <T extends { netCents: number }>(rows: T[]) =>
    rows.sort((a, b) => b.netCents - a.netCents);

  return {
    summary: {
      grossCents,
      refundedCents,
      netCents,
      paidCount,
      refundCount,
      pendingCents: pending.reduce((sum, p) => sum + p.amountCents, 0),
      pendingCount: pending.length,
      discountCents: [...discounts.values()].reduce((sum, d) => sum + d.discountCents, 0),
    },
    byPeriod: [...periods]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, m]) => ({
        period,
        grossCents: m.grossCents,
        refundedCents: m.refundedCents,
        netCents: m.netCents,
      })),
    byCourse: byNet(
      [...courses].map(([courseCode, money]) => ({
        courseCode,
        courseTitle: titles.get(courseCode) ?? courseCode,
        category: categoryOf(courseCode),
        ...money,
      })),
    ),
    byMethod: byNet([...methods].map(([method, money]) => ({ method, ...money }))),
    byType: byNet([...types].map(([type, money]) => ({ type, ...money }))),
    byDiscount: [...discounts.values()].sort((a, b) => b.discountCents - a.discountCents),
  };
}

/** Single online courses against the learning pass, counted by the rules of the finance report. */
export function buildOnlineIncome(
  payments: AdminPaymentDetail[],
  { from, to, groupBy }: Pick<FinanceFilters, "from" | "to" | "groupBy">,
): OnlineIncome {
  const of = (type: PaymentType) =>
    buildFinanceReport(payments, {
      from,
      to,
      groupBy,
      type,
      category: "",
      course: "",
      method: "",
    });
  const single = of("online_course");
  const pass = of("learning_pass");
  const total = single.summary.netCents + pass.summary.netCents;
  // More refunded than sold on one side gives no share that means anything.
  const share =
    total > 0 && single.summary.netCents >= 0 && pass.summary.netCents >= 0
      ? Math.round((single.summary.netCents / total) * 100)
      : null;
  const row = ({ summary }: FinanceReport, sharePercent: number | null) => ({
    sold: summary.paidCount,
    paidCents: summary.grossCents,
    refundedCents: summary.refundedCents,
    netCents: summary.netCents,
    sharePercent,
  });
  const net = (report: FinanceReport, period: string) =>
    report.byPeriod.find((r) => r.period === period)?.netCents ?? 0;
  const periods = new Set([...single.byPeriod, ...pass.byPeriod].map((r) => r.period));

  return {
    single: row(single, share),
    pass: row(pass, share === null ? null : 100 - share),
    byPeriod: [...periods].sort().map((period) => ({
      period,
      singleNetCents: net(single, period),
      passNetCents: net(pass, period),
    })),
    byCourse: single.byCourse.map((c) => ({
      code: c.courseCode,
      title: c.courseTitle,
      sold: c.paidCount,
      netCents: c.netCents,
    })),
  };
}
