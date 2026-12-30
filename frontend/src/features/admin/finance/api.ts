import { apiFetch } from "@/lib/api/client";
import { fetchAllPages, queryString, type Person } from "@/lib/api/phase2";

export type Reconciliation = {
  id: string;
  from: string;
  to: string;
  fileName: string;
  uploadedAt: string;
  uploadedBy: Person;
  matchedCount: number;
  mismatchCount: number;
  openCount: number;
  providerTotalCents: number;
  ourTotalCents: number;
};
export type Mismatch = {
  id: string;
  kind: "missing_at_provider" | "missing_here" | "amount_differs";
  paymentId: string | null;
  providerReference: string | null;
  ourAmountCents: number | null;
  providerAmountCents: number | null;
  occurredAt: string;
  note: string | null;
  resolvedAt: string | null;
  resolvedBy: Person | null;
};
export type ReconciliationDetail = { reconciliation: Reconciliation; mismatches: Mismatch[] };

const base = "/reconciliations";

export const getReconciliations = () => fetchAllPages<Reconciliation>(base, "reconciliations");
export const getReconciliation = (id: string) =>
  apiFetch<ReconciliationDetail>(`${base}/${encodeURIComponent(id)}`);
export async function uploadReconciliation({
  file,
  from,
  to,
}: {
  file: File;
  from: string;
  to: string;
}) {
  const body = new FormData();
  body.set("file", file);
  body.set("from", from);
  body.set("to", to);
  // Replaces apiFetch's JSON Content-Type with the multipart one and its boundary.
  const encoded = new Response(body);
  return apiFetch<ReconciliationDetail>(base, {
    method: "POST",
    headers: { "Content-Type": encoded.headers.get("content-type")! },
    body: await encoded.blob(),
  });
}
export const resolveMismatch = (id: string, mismatchId: string, note: string) =>
  apiFetch<{ mismatch: Mismatch }>(
    `${base}/${encodeURIComponent(id)}/mismatches/${encodeURIComponent(mismatchId)}/resolve`,
    { method: "POST", body: JSON.stringify({ note }) },
  );

export type IncomeRow = {
  sold: number;
  paidCents: number;
  refundedCents: number;
  netCents: number;
  /** Of the net of both. Null when that total is not positive. */
  sharePercent: number | null;
};
// GET /api/reports/online-income (D59 draft).
export type OnlineIncome = {
  single: IncomeRow;
  pass: IncomeRow;
  byPeriod: { period: string; singleNetCents: number; passNetCents: number }[];
  byCourse: { code: string; title: string; sold: number; netCents: number }[];
};

export const getOnlineIncome = (filters: { from: string; to: string; groupBy: string }) =>
  apiFetch<OnlineIncome>(`/reports/online-income${queryString(filters)}`);
