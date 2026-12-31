import type { CourseContent } from "@/features/catalog/content";
import type { StaffRole } from "@/lib/auth/permissions";

import { ApiError, apiFetch } from "./client";

// Types and helpers shared by the Phase 2 screens, as in docs/api-contract.md. Money is integer US
// cents. The API works out every price, discount and total; the frontend only shows them.
export type Person = { id: string; name: string };

export const PAYMENT_STATUSES = [
  "pending",
  "pending_verification",
  "paid",
  "failed",
  "expired",
  "under_review",
  "refunded",
  "partially_refunded",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
/** Free courses are `not_required`; Phase 1 enrollments in paid courses are `grandfathered`. */
export type EnrollmentPaymentStatus = PaymentStatus | "not_required" | "grandfathered";
export const PAYMENT_METHODS = ["khqr", "bank_transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_TYPES = [
  "enrollment",
  "group",
  "membership",
  "online_course",
  "learning_pass",
] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export type QuoteLine = {
  courseCode: string | null;
  title: string;
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
  totalCents: number;
};
/** `code`: a discount code on a single online course, with the code itself in `promotionId`. */
export type DiscountSource =
  "member" | "early_bird" | "fifty_off" | "buy_one_get_one" | "group" | "code";
export type QuoteDiscount = {
  source: DiscountSource;
  promotionId: string | null;
  name: string;
  percentOff: number | null;
  amountCents: number;
  applied: boolean;
  reason:
    | null
    | "lower_than_applied"
    | "not_member"
    | "course_not_eligible"
    | "too_few_attendees"
    | "free_course_not_chosen"
    | "free_course_not_eligible"
    | "limit_reached"
    | "outside_period";
};
export type Quote = {
  kind: PaymentType;
  currency: "USD";
  lines: QuoteLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  isMember: boolean;
  discounts: QuoteDiscount[];
  freeCourses: { code: string; title: string; startsAt: string; priceCents: number }[];
};

export type QuoteRequest =
  | { kind: "enrollment"; courseCode: string; freeCourseCode?: string }
  | { kind: "group"; courseCode: string; attendeeCount: number };
/** A preview: it holds no seat and stores nothing. */
export async function getQuote(body: QuoteRequest) {
  const ask = () =>
    apiFetch<{ quote: Quote }>("/pricing/quote", { method: "POST", body: JSON.stringify(body) });
  try {
    return await ask();
  } catch (e) {
    if (e instanceof ApiError) throw e;
    // The network failed. A quote saves nothing, so unlike any other POST it may be sent again.
    await new Promise((resolve) => setTimeout(resolve, 500));
    return ask();
  }
}

export type CompletionRules = {
  minAttendance: number;
  assessment: "none" | "pass_fail" | "score";
  passMark: number | null;
};
export type AssessmentResult = { score: number | null; passed: boolean };
export type BatchStatus =
  "draft" | "open" | "full" | "closed" | "running" | "completed" | "cancelled";

export const AUDIT_OBJECT_TYPES = [
  "enrollment",
  "payment",
  "refund",
  "membership",
  "plan_price",
  "pass_price",
  "promotion",
  "group_registration",
  "reconciliation",
  "course",
  "batch",
  "attendance",
  "assessment",
  "certificate",
  "course_access",
  "trainer",
  "event",
  "inquiry",
  "user",
  "settings",
] as const;
export type AuditObjectType = (typeof AUDIT_OBJECT_TYPES)[number];
export type AuditEntry = {
  id: string;
  at: string;
  /** Null for scheduled jobs and Bakong. */
  actor: (Person & { role: StaffRole | "student" }) | null;
  action: string;
  objectType: AuditObjectType;
  objectId: string;
  changes: { field: string; from: unknown; to: unknown }[];
  reason: string | null;
};

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
/** The price fields `CourseItem` gains in Phase 2. `yourPriceCents` is for whoever is asking. */
export type CoursePrice = {
  code: string;
  priceCents: number;
  memberPriceCents: number | null;
  yourPriceCents: number;
  promotion: {
    type: Exclude<DiscountSource, "code">;
    name: string;
    percentOff: number | null;
    endsAt: string;
    priceCents: number | null;
  } | null;
};

/** What `CourseItem` says about seats now that batches are live. */
export type CourseSeats = {
  status: "open" | "few" | "waitlist" | "closed";
  seatsLeft: number | null;
  deadline: string;
  batchStatus: BatchStatus;
};
export type CourseBatch = CourseSeats & {
  code: string;
  startsAt: string;
  endsAt: string;
  durationLabel: string;
};
/** The parts of a course answer the built pages fill in; which ones arrive depends on the API. */
export type CourseUpdate = { code: string; batches?: CourseBatch[] } & Partial<CoursePrice> &
  Partial<CourseSeats> &
  Partial<CourseContent>;

export const formatCents = (cents: number) => money.format(cents / 100);

/** Query string from filters; empty values are left out. Starts with "?" unless empty. */
export function queryString(filters: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, String(value));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * Loads every page of a paged list, because DataTable searches, sorts and exports in the browser.
 * shortcut: one request per 100 rows, move DataTable to server paging when lists pass a few thousand.
 */
export async function fetchAllPages<T>(
  path: string,
  key: string,
  filters: Record<string, string | number | undefined> = {},
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const body = await apiFetch<Record<string, unknown> & { total: number }>(
      `${path}${queryString({ ...filters, page, limit: 100 })}`,
    );
    const rows = body[key] as T[];
    items.push(...rows);
    if (rows.length === 0 || items.length >= body.total) return items;
  }
}

// Payments (Finance endpoints). Shared by the Payments, Reconciliation and Finance report screens.
export type PaymentDocument = {
  id: string;
  kind: "invoice" | "receipt" | "credit_note";
  number: string;
  issuedAt: string;
  amountCents: number;
};
export type Refund = {
  id: string;
  amountCents: number;
  reason: string;
  method: "provider" | "manual";
  manualReference: string | null;
  createdAt: string;
  createdBy: Person;
};
export type PaymentEvent = {
  id: string;
  at: string;
  type:
    | "created"
    | "callback"
    | "status_check"
    | "transfer_submitted"
    | "paid"
    | "failed"
    | "expired"
    | "under_review"
    | "approved"
    | "rejected"
    | "refunded";
  actor: Person | null;
  note: string | null;
};
export type AdminPayment = {
  id: string;
  type: PaymentType;
  reference: string;
  title: string;
  courseCode: string | null;
  status: PaymentStatus;
  method: PaymentMethod;
  amountCents: number;
  refundedCents: number;
  currency: "USD";
  payerName: string;
  payerEmail: string;
  studentId: string | null;
  refundDue: boolean;
  createdAt: string;
  paidAt: string | null;
  /** List rows only: what the verification queue and "Checked by" show. */
  hasProof: boolean;
  /** USD cents the bank or Bakong reported. Null when nothing, or not in USD. */
  receivedCents: number | null;
  /** "finance" for a staff decision, "bakong" for automatic KHQR confirmation. */
  checkedBy: "finance" | "bakong" | null;
  checkedAt: string | null;
};
export type AdminPaymentDetail = Omit<
  AdminPayment,
  "hasProof" | "receivedCents" | "checkedBy" | "checkedAt"
> & {
  quote: Quote;
  enrollments: { reference: string; name: string; status: "pending" | "confirmed" | "cancelled" }[];
  providerReference: string | null;
  transferReference: string | null;
  proofUrl: string | null;
  received: { amount: string; currency: string } | null;
  refundableCents: number;
  policyRefundCents: number;
  providerRefundAvailable: boolean;
  documents: PaymentDocument[];
  refunds: Refund[];
  events: PaymentEvent[];
};

type RevenueRow = {
  paidCount: number;
  grossCents: number;
  refundedCents: number;
  netCents: number;
};
export type FinanceReport = {
  summary: {
    grossCents: number;
    refundedCents: number;
    netCents: number;
    paidCount: number;
    refundCount: number;
    pendingCents: number;
    pendingCount: number;
    discountCents: number;
  };
  byPeriod: { period: string; grossCents: number; refundedCents: number; netCents: number }[];
  byCourse: (RevenueRow & { courseCode: string; courseTitle: string; category: string })[];
  byMethod: (RevenueRow & { method: PaymentMethod })[];
  byType: (RevenueRow & { type: PaymentType })[];
  byDiscount: {
    source: DiscountSource;
    promotionId: string | null;
    name: string;
    usedCount: number;
    discountCents: number;
  }[];
};
export const getFinanceReport = (filters: Record<string, string>) =>
  apiFetch<FinanceReport>(`/reports/finance${queryString(filters)}`);
