import { apiFetch } from "@/lib/api/client";
import {
  queryString,
  type PaymentDocument,
  type PaymentMethod,
  type PaymentStatus,
  type PaymentType,
} from "@/lib/api/phase2";

// The student's own payments (P2.3-10 draft in docs/api-contract.md).
export type MyPayment = {
  id: string;
  type: PaymentType;
  reference: string;
  title: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCents: number;
  refundedCents: number;
  currency: "USD";
  createdAt: string;
  paidAt: string | null;
  /** Set only while the order can still be paid. */
  payToken: string | null;
  documents: PaymentDocument[];
};
export type MyPaymentsPage = {
  payments: MyPayment[];
  total: number;
  page: number;
  pageSize: number;
};

export const getMyPayments = (query: { type?: PaymentType; page?: number; pageSize?: number }) =>
  apiFetch<MyPaymentsPage>(`/payments${queryString(query)}`);
