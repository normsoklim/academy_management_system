import { ApiError, apiFetch } from "@/lib/api/client";
import type {
  EnrollmentPaymentStatus,
  PaymentMethod,
  PaymentStatus,
  PaymentType,
  Quote,
} from "@/lib/api/phase2";

// Checkout (P2.3-05 draft in docs/api-contract.md). Whoever holds the pay link can pay; no session.
export type CheckoutPayment = {
  id: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCents: number;
  currency: "USD";
  createdAt: string;
  khqr: {
    /** An image data URL made by the API. */
    qrImage: string;
    merchantName: string;
    deeplink: string | null;
    expiresAt: string;
  } | null;
  bankAccount: { bankName: string; accountName: string; accountNumber: string } | null;
};

export type CheckoutOrder = {
  type: PaymentType;
  reference: string;
  title: string;
  courseCode: string | null;
  startsAt: string | null;
  quote: Quote;
  paymentStatus: EnrollmentPaymentStatus;
  payBy: string | null;
  methods: PaymentMethod[];
  payment: CheckoutPayment | null;
};

export const checkoutHref = (payToken: string) => `/checkout/${encodeURIComponent(payToken)}`;

export const getCheckout = (payToken: string) =>
  apiFetch<{ order: CheckoutOrder }>(`/pay/${encodeURIComponent(payToken)}`, { cache: "no-store" });
/** Sends no amount: the API charges the price it stored. */
export const startPayment = (payToken: string, method: PaymentMethod) =>
  apiFetch<{ order: CheckoutOrder }>("/payments", {
    method: "POST",
    body: JSON.stringify({ payToken, method }),
  });

/** Asks for a presigned URL, PUTs the file there and returns the key to submit with. */
export async function uploadPaymentProof(payToken: string, file: File) {
  const { uploadUrl, proofKey } = await apiFetch<{ uploadUrl: string; proofKey: string }>(
    "/uploads/payment-proof",
    {
      method: "POST",
      body: JSON.stringify({ payToken, contentType: file.type, size: file.size }),
    },
  );
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!res.ok) throw new ApiError(res.status, null);
  return proofKey;
}

/** Only puts the payment in Finance's queue. It never marks it paid. */
export const submitTransfer = (body: {
  payToken: string;
  transferReference: string;
  proofKey?: string;
}) =>
  apiFetch<{ order: CheckoutOrder }>("/payments/transfer", {
    method: "POST",
    body: JSON.stringify(body),
  });

export type CheckoutStep = "start" | "scan" | "transfer" | "checking" | "paid" | "closed";

/** Which screen to show. Only the API's status can lead to "paid". */
export function checkoutStep({ paymentStatus, payment, methods }: CheckoutOrder): CheckoutStep {
  if (
    paymentStatus === "paid" ||
    paymentStatus === "not_required" ||
    paymentStatus === "grandfathered"
  )
    return "paid";
  if (paymentStatus === "pending_verification" || paymentStatus === "under_review")
    return "checking";
  if (paymentStatus !== "pending") return "closed";
  if (payment?.status === "pending" && payment.khqr) return "scan";
  if (payment?.status === "pending" && payment.bankAccount) return "transfer";
  return methods.length ? "start" : "closed";
}
