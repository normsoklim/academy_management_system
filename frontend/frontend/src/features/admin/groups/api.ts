import { apiFetch } from "@/lib/api/client";
import { fetchAllPages, type Quote } from "@/lib/api/phase2";

import type { RejectInput } from "./schema";

export const GROUP_STATUSES = [
  "quote_requested",
  "awaiting_payment",
  "paid",
  "rejected",
  "expired",
] as const;
export type GroupStatus = (typeof GROUP_STATUSES)[number];

export type Attendee = {
  name: string;
  email: string;
  phone: string;
  organization: string;
  position: string;
};

export type AdminGroupRegistration = {
  id: string;
  status: GroupStatus;
  courseCode: string;
  courseTitle: string;
  startsAt: string;
  organizer: { name: string; email: string; phone: string; organization: string };
  attendeeCount: number;
  totalCents: number | null;
  createdAt: string;
  decidedAt: string | null;
  decidedBy: { id: string; name: string } | null;
  reason: string | null;
};

export type GroupDetailData = {
  groupRegistration: AdminGroupRegistration;
  attendees: (Attendee & { reference: string | null; alreadyEnrolled: boolean })[];
  quote: Quote | null;
  seatsLeft: number;
  paymentId: string | null;
};

const BASE = "/group-registrations";
const path = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export const getGroups = (course: string) =>
  fetchAllPages<AdminGroupRegistration>(BASE, "groupRegistrations", { course });
export const getGroup = (id: string) => apiFetch<GroupDetailData>(path(id));
export const rejectGroup = (id: string, input: RejectInput) =>
  apiFetch<{ groupRegistration: AdminGroupRegistration }>(`${path(id)}/reject`, {
    method: "POST",
    body: JSON.stringify(input),
  });
