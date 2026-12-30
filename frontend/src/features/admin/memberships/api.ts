import { apiFetch } from "@/lib/api/client";
import { fetchAllPages, queryString, type PaymentMethod } from "@/lib/api/phase2";

export const MEMBERSHIP_STATUSES = [
  "pending_payment",
  "active",
  "grace",
  "cancelled",
  "expired",
] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export type AdminMembership = {
  id: string;
  studentId: string | null;
  name: string;
  email: string;
  status: MembershipStatus;
  benefitActive: boolean;
  priceCents: number;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  cancelledAt: string | null;
  createdAt: string;
  discountPercent: number;
  paymentMethod: PaymentMethod;
  savedCents: number;
  memberCourseCount: number;
  reminderSentAt: string | null;
  payments: MembershipPayment[];
};

export type MembershipPayment = {
  id: string;
  at: string;
  amountCents: number;
  status: "pending_verification" | "paid" | "failed";
};

type Counts = { new: number; renewed: number; cancelled: number; expired: number };
export type MembershipReport = {
  summary: Counts & { active: number; expiringIn30Days: number };
  byPeriod: (Counts & { period: string })[];
};

export const getAllMemberships = () =>
  fetchAllPages<AdminMembership>("/memberships", "memberships");

export const getMembershipReport = (filters: { from?: string; to?: string; groupBy?: string }) =>
  apiFetch<MembershipReport>(`/reports/memberships${queryString(filters)}`);

const post = (id: string, action: "cancel" | "resume" | "reminder", body?: object) =>
  apiFetch<{ membership: AdminMembership }>(
    `/memberships/${encodeURIComponent(id)}/${action}`,
    { method: "POST", body: body && JSON.stringify(body) },
  );
export const cancelMembership = (id: string, body: { reason: string }) => post(id, "cancel", body);
export const resumeMembership = (id: string) => post(id, "resume");
export const sendRenewalReminder = (id: string) => post(id, "reminder");
