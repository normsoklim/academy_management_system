import { apiFetch } from "@/lib/api/client";
import { fetchFile } from "@/lib/api/documents";
import { fetchAllPages, queryString, type AssessmentResult, type Person } from "@/lib/api/phase2";

// Types as in docs/api-contract.md, "Phase 2 certificates endpoints".
export type CertificateStatus = "valid" | "revoked";

export type CertificateKind = "batch" | "online";

export type AdminCertificate = {
  number: string;
  status: CertificateStatus;
  reference: string;
  studentId: string;
  studentName: string;
  courseCode: string;
  courseTitle: string;
  kind: CertificateKind;
  /** The class dates. Null for an online course. */
  startsAt: string | null;
  endsAt: string | null;
  /** When the online course was finished. Null for a batch. */
  completedAt: string | null;
  issuedAt: string;
  /** Null when the course issues by itself. */
  issuedBy: Person | null;
  revokedAt: string | null;
  revokedBy: Person | null;
  revokeReason: string | null;
};

export type EligibilityReason =
  | "batch_not_completed"
  | "no_sessions"
  | "attendance_unmarked"
  | "attendance_below_minimum"
  | "assessment_missing"
  | "assessment_failed";

export type CertificateCandidate = {
  reference: string;
  studentId: string;
  name: string;
  courseCode: string;
  courseTitle: string;
  kind: CertificateKind;
  endsAt: string | null;
  completedAt: string | null;
  attendanceRate: number | null;
  assessment: AssessmentResult | null;
  eligibility: { eligible: boolean; reasons: EligibilityReason[] };
};

export type CertificateReport = {
  summary: {
    issued: number;
    revoked: number;
    lookupsByToken: number;
    lookupsByNumber: number;
    /** Confirmed enrollments of completed certificate batches whose last day is in the period (D63). */
    completedBatchEnrollments: number;
    /** Those of them that met the completion rules. */
    eligibleEnrollments: number;
  };
  byPeriod: { period: string; issued: number; revoked: number }[];
  byCourse: {
    courseCode: string;
    courseTitle: string;
    category: string;
    issued: number;
    revoked: number;
  }[];
};

export const getCertificates = () =>
  fetchAllPages<AdminCertificate>("/certificates", "certificates");

export const getCandidates = () =>
  fetchAllPages<CertificateCandidate>("/certificates/candidates", "candidates", {
    eligible: "true",
  });

export const getCertificateReport = (
  filters: { from?: string; to?: string; category?: string; groupBy?: string } = {},
) => apiFetch<CertificateReport>(`/reports/certificates${queryString(filters)}`);

export const issueCertificates = (references: string[]) =>
  apiFetch<{ certificates: AdminCertificate[] }>("/certificates", {
    method: "POST",
    body: JSON.stringify({ references }),
  });

export const revokeCertificate = (id: string, reason: string) =>
  apiFetch<{ certificate: AdminCertificate }>(`/certificates/${encodeURIComponent(id)}/revoke`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });

export const getCertificatePdf = async (id: string) =>
  (await fetchFile(`/certificates/${encodeURIComponent(id)}/pdf`)).blob;
