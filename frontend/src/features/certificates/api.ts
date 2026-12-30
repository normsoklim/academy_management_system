import { ApiError, apiFetch } from "@/lib/api/client";

// The public check (P2.5-10 draft in docs/api-contract.md). By number the API leaves out the
// name, course code and dates, because numbers can be guessed.
export type VerifiedCertificate = {
  status: "valid" | "revoked";
  courseTitle: string;
  issuedAt: string;
  studentName?: string;
  courseCode?: string;
  startsAt?: string;
  endsAt?: string;
  revokedAt?: string | null;
};

export type Lookup = { token: string } | { number: string };

export async function verifyCertificate(lookup: Lookup) {
  const value = "token" in lookup ? lookup.token : lookup.number;
  // "." and ".." are path steps in an address, so they would never reach the check.
  if (/^\.+$/.test(value)) throw new ApiError(404, { code: "certificate_not_found" });
  return apiFetch<{ certificate: VerifiedCertificate }>(
    `/verify/${"token" in lookup ? "" : "number/"}${encodeURIComponent(value)}`,
    // A revocation must show at once.
    { cache: "no-store" },
  );
}
