import type { CertificateReport } from "@/features/admin/certificates/api";
import type { MembershipReport } from "@/features/admin/memberships/api";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import type { AttendanceReport, LearningReport } from "@/features/admin/reports/api";
import { reportPresets, type AdminReport } from "@/features/admin/reports/compute";
import type { FinanceReport } from "@/lib/api/phase2";

/** Inclusive days (YYYY-MM-DD) in Cambodia time. */
export type Range = { from: string; to: string };

const DAY = 86_400_000;
const shift = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

/** A real day from 2000 on, so a year that is still being typed is not used. */
const validDay = (value: string | null) =>
  value && /^2\d{3}-\d{2}-\d{2}$/.test(value) && Date.parse(value) && shift(value, 0) === value
    ? value
    : "";

/** The dates of the URL. Without usable ones: the last three months, up to today. */
export function parseRange(params: URLSearchParams, now = new Date()): Range {
  const today = cambodiaDay(now.toISOString());
  const start = reportPresets(now).find((p) => p.key === "last3Months")!.from;
  const to = validDay(params.get("to"));
  const range = {
    from: validDay(params.get("from")) || start,
    // Days still to come would make the comparison unfair.
    to: to && to < today ? to : today,
  };
  return range.from <= range.to ? range : { from: start, to: today };
}

/** The equally long range that ends the day before this one starts. */
export function rangeBefore({ from, to }: Range): Range {
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
  return { from: shift(from, -days), to: shift(from, -1) };
}

/** The reports behind the KPIs. One whose feature is off is missing. */
export type KpiReports = {
  registrations: AdminReport;
  attendance?: AttendanceReport;
  certificates?: CertificateReport;
  memberships?: MembershipReport;
  finance?: FinanceReport;
  learning?: LearningReport;
};

export type Measure = {
  key: string;
  unit: "count" | "percent" | "cents";
  now: number | null;
  /** Left out when an earlier range would say nothing or something wrong. */
  before?: number | null;
};
export type KpiKey =
  | "students"
  | "enrollments"
  | "fillRate"
  | "attendance"
  | "completion"
  | "memberships"
  | "revenue"
  | "learning"
  | "certificates";
/** The first measure is the headline of the card. */
export type Kpi = { key: KpiKey; href?: string; measures: [Measure, ...Measure[]] };

const rate = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

/** The nine KPIs of the project plan (section 16), each from the report that already counts it. */
export function buildKpis(now: KpiReports, before: KpiReports, { from, to }: Range): Kpi[] {
  const dates = `from=${from}&to=${to}`;
  const reports = (view?: string) => `/admin/reports?${view ? `view=${view}&` : ""}${dates}`;
  const measure =
    <R>(a: R, b: R) =>
    (key: string, unit: Measure["unit"], pick: (report: R) => number | null): Measure => ({
      key,
      unit,
      now: pick(a),
      before: pick(b),
    });
  const single = (key: string, unit: Measure["unit"], value: number | null): Measure => ({
    key,
    unit,
    now: value,
  });

  const registrations = measure(now.registrations.summary, before.registrations.summary);
  const kpis: Kpi[] = [
    {
      key: "students",
      href: reports(),
      measures: [registrations("newStudents", "count", (s) => s.newStudents)],
    },
    {
      key: "enrollments",
      href: reports(),
      measures: [
        registrations("confirmed", "count", (s) => s.confirmedRegistrations),
        registrations("pending", "count", (s) => s.pendingRegistrations),
        registrations("cancelled", "count", (s) => s.cancelledRegistrations),
      ],
    },
    {
      key: "fillRate",
      href: reports(),
      measures: [single("fillRate", "percent", now.registrations.summary.averageFillRate)],
    },
  ];

  if (now.attendance && before.attendance) {
    const attendance = measure(now.attendance.summary, before.attendance.summary);
    kpis.push({
      key: "attendance",
      href: reports("attendance"),
      measures: [
        attendance("attendanceRate", "percent", (s) => s.attendanceRate),
        attendance("sessions", "count", (s) => s.sessions),
        attendance("unmarked", "count", (s) => s.unmarked),
      ],
    });
  }
  // Completion follows the attendance and result rules of the batches, so it needs both features.
  if (now.attendance && now.certificates && before.certificates) {
    const completion = measure(now.certificates.summary, before.certificates.summary);
    kpis.push({
      key: "completion",
      measures: [
        completion("completionRate", "percent", (s) =>
          rate(s.eligibleEnrollments, s.completedBatchEnrollments),
        ),
        completion("eligible", "count", (s) => s.eligibleEnrollments),
        completion("enrolled", "count", (s) => s.completedBatchEnrollments),
      ],
    });
  }
  if (now.memberships && before.memberships) {
    const memberships = measure(now.memberships.summary, before.memberships.summary);
    kpis.push({
      key: "memberships",
      href: reports("memberships"),
      measures: [
        single("active", "count", now.memberships.summary.active),
        memberships("new", "count", (s) => s.new),
        memberships("renewed", "count", (s) => s.renewed),
        // Renewing after a cancellation clears it, so an earlier range would count too few.
        single("membersCancelled", "count", now.memberships.summary.cancelled),
        memberships("expired", "count", (s) => s.expired),
      ],
    });
  }
  if (now.finance && before.finance) {
    const finance = measure(now.finance.summary, before.finance.summary);
    kpis.push({
      key: "revenue",
      href: `/admin/payments/reports?${dates}`,
      measures: [
        finance("net", "cents", (s) => s.netCents),
        finance("paid", "cents", (s) => s.grossCents),
        finance("refunded", "cents", (s) => s.refundedCents),
      ],
    });
  }
  if (now.learning && before.learning) {
    const learning = measure(now.learning.summary, before.learning.summary);
    kpis.push({
      key: "learning",
      href: reports("learning"),
      measures: [
        learning("activeLearners", "count", (s) => s.activeLearners),
        learning("lessonsFinished", "count", (s) => s.lessonsFinished),
        learning("quizPass", "percent", (s) => s.quizPassPercent),
        learning("coursesFinished", "count", (s) => s.coursesFinished),
      ],
    });
  }
  if (now.certificates && before.certificates) {
    const certificates = measure(now.certificates.summary, before.certificates.summary);
    kpis.push({
      key: "certificates",
      href: reports("certificates"),
      measures: [
        certificates("issued", "count", (s) => s.issued),
        certificates("checked", "count", (s) => s.lookupsByToken + s.lookupsByNumber),
        certificates("revoked", "count", (s) => s.revoked),
      ],
    });
  }
  return kpis;
}

/**
 * How a measure moved: percent for counts and money, points for a rate. Null when that means
 * nothing: no comparison, no data, or nothing to divide by.
 */
export function change({ unit, now, before }: Measure): number | null {
  if (now === null || before === undefined || before === null) return null;
  if (unit === "percent") return Math.round((now - before) * 10) / 10;
  return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}
