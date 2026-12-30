import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type AdminPayment,
  type PaymentMethod,
  type PaymentStatus,
} from "@/lib/api/phase2";

import { cambodiaDay, day } from "../registrations/rules";

export const inQueue = (p: Pick<AdminPayment, "status">) =>
  p.status === "pending_verification" || p.status === "under_review";

/** What waits for Finance shows in the queue, never in the list, so it is not a choice here. */
export const LIST_STATUSES = PAYMENT_STATUSES.filter((status) => !inQueue({ status }));

export type PaymentFilters = {
  status: PaymentStatus | "";
  method: PaymentMethod | "";
  course: string;
  from: string;
  to: string;
};

/** Reads filters from a URL query; unknown or malformed values are dropped. */
export function parsePaymentFilters(params: URLSearchParams): PaymentFilters {
  const status = params.get("status") as PaymentStatus;
  const method = params.get("method") as PaymentMethod;
  return {
    status: LIST_STATUSES.includes(status) ? status : "",
    method: PAYMENT_METHODS.includes(method) ? method : "",
    // Memberships have no course.
    course: params.get("type") === "membership" ? "" : (params.get("course")?.trim() ?? ""),
    from: day(params.get("from")),
    to: day(params.get("to")),
  };
}

/** Dates are the day the payment was created, in Cambodia, as in the contract. */
export function matchesPaymentFilters(
  p: Pick<AdminPayment, "type" | "status" | "method" | "courseCode" | "createdAt">,
  filters: PaymentFilters,
) {
  const created = cambodiaDay(p.createdAt);
  return (
    (!filters.status || p.status === filters.status) &&
    (!filters.method || p.method === filters.method) &&
    // The Memberships count sits next to the course list, and the course does not apply to it.
    (!filters.course || p.type === "membership" || p.courseCode === filters.course) &&
    (!filters.from || created >= filters.from) &&
    (!filters.to || created <= filters.to)
  );
}
