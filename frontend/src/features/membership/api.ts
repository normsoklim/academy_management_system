import type { MembershipStatus } from "@/features/admin/memberships/api";
import { apiFetch } from "@/lib/api/client";

// Student membership endpoints (P2.2 draft in docs/api-contract.md). The API decides who is a member.
export type PublicPlan = {
  name: string;
  priceCents: number;
  currency: "USD";
  interval: "month";
  discountPercent: number;
};

export type Membership = {
  id: string;
  status: MembershipStatus;
  benefitActive: boolean;
  priceCents: number;
  startedAt: string | null;
  currentPeriodEnd: string | null;
  graceUntil: string | null;
  cancelledAt: string | null;
  renewalPriceCents: number | null;
  canRenew: boolean;
  canCancel: boolean;
  payToken: string | null;
};

export const getMembershipPlan = () => apiFetch<{ plan: PublicPlan | null }>("/subscription-plans");
export const getMyMembership = () => apiFetch<{ membership: Membership | null }>("/memberships");
export const joinMembership = () =>
  apiFetch<{ membership: Membership }>("/memberships/purchase", { method: "POST", body: "{}" });
export const renewMembership = () =>
  apiFetch<{ membership: Membership }>("/me/membership/renew", { method: "POST", body: "{}" });
export const cancelMyMembership = () =>
  apiFetch<{ membership: Membership }>("/me/membership/cancel", { method: "POST", body: "{}" });
