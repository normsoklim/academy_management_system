import { apiFetch } from "@/lib/api/client";
import {
  fetchAllPages,
  queryString,
  type AdminPayment,
  type AdminPaymentDetail,
} from "@/lib/api/phase2";

import type { RefundRequest, VerifyRequest } from "./schema";

const path = (id: string) => `/payments/${encodeURIComponent(id)}`;

export const getPayments = (filters: Record<string, string>) =>
  fetchAllPages<AdminPayment>("/payments", "payments", filters);

export const getPayment = (id: string) => apiFetch<{ payment: AdminPaymentDetail }>(path(id));

/** Waiting for Finance, shown newest first. */
export async function getQueue() {
  // shortcut: the 100 waiting longest; newer ones appear as these are decided.
  const { payments, total } = await apiFetch<{ payments: AdminPayment[]; total: number }>(
    `/payments${queryString({ pageSize: 100, sort: "oldest" })}&status=pending_verification&status=under_review`,
  );
  return { items: payments.toReversed(), total };
}

/** Proof links expire within minutes, so a fresh one is fetched on each click. */
export async function openProof(paymentId: string) {
  // Opened before the request, so the popup blocker still sees the click.
  const tab = window.open("", "_blank");
  if (!tab) return false;
  tab.opener = null;
  try {
    const { proofUrl } = (await getPayment(paymentId)).payment;
    if (proofUrl) {
      tab.location.replace(proofUrl);
      return true;
    }
  } catch {
    // The caller shows the message.
  }
  tab.close();
  return false;
}

export const verifyPayment = (id: string, body: VerifyRequest) =>
  apiFetch<{ payment: AdminPaymentDetail }>(`${path(id)}/verify`, {
    method: "POST",
    body: JSON.stringify(body),
  });

export const refundPayment = (id: string, body: RefundRequest, idempotencyKey: string) =>
  apiFetch<{ payment: AdminPaymentDetail }>(`${path(id)}/refunds`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
  });
