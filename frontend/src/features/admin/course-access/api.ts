import { apiFetch } from "@/lib/api/client";
import { fetchAllPages, type PaymentMethod } from "@/lib/api/phase2";

import type { GiveInput } from "./schema";

// Course access (Phase 3 draft in docs/api-contract.md): who may watch what, and until when.
export const ACCESS_STATUSES = ["active", "waiting", "ended", "removed"] as const;
export type AccessStatus = (typeof ACCESS_STATUSES)[number];
export type CourseAccess = {
  id: string;
  studentId: string;
  studentName: string;
  kind: "course" | "pass";
  /** Null for the pass. */
  courseCode: string | null;
  title: string;
  /** `waiting`: Finance still checks the payment, so nothing is open yet. */
  status: AccessStatus;
  /** Null while waiting, and for a grant without an end. */
  until: string | null;
  /** How it was paid. Null for a grant by the Academy. */
  paidBy: PaymentMethod | null;
  canExtend: boolean;
  canRemove: boolean;
};

export const EXTEND_DAYS = 30;
export const getCourseAccess = () => fetchAllPages<CourseAccess>("/course-access", "access");
const change = (action: "extend" | "remove") => (id: string, reason: string) =>
  apiFetch<{ access: CourseAccess }>(`/course-access/${encodeURIComponent(id)}/${action}`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
/** Adds EXTEND_DAYS to the end, or to today when it is already over. The API works out the date. */
export const extendAccess = change("extend");
export const removeAccess = change("remove");
/** Opens a course for a student without a payment. */
export const giveAccess = (input: GiveInput) =>
  apiFetch<{ access: CourseAccess }>("/course-access", {
    method: "POST",
    body: JSON.stringify(input),
  });
