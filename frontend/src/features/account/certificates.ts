import { apiFetch } from "@/lib/api/client";
import { queryString } from "@/lib/api/phase2";

// The student's own certificates (P2.5-12 draft in docs/api-contract.md).
export type MyCertificate = {
  number: string;
  status: "valid" | "revoked";
  courseCode: string;
  courseTitle: string;
  startsAt: string;
  endsAt: string;
  issuedAt: string;
  revokedAt: string | null;
  verificationUrl: string;
};
export type MyCertificatesPage = {
  certificates: MyCertificate[];
  total: number;
  page: number;
  pageSize: number;
};

export const getMyCertificates = (query: { page?: number; pageSize?: number }) =>
  apiFetch<MyCertificatesPage>(`/certificates/my-certificates${queryString(query)}`);
