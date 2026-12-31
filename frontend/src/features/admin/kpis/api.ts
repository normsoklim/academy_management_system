import { getCertificateReport } from "@/features/admin/certificates/api";
import { getMembershipReport } from "@/features/admin/memberships/api";
import { getAttendanceReport, getLearningReport } from "@/features/admin/reports/api";
import { getAdminReports } from "@/lib/api/client";
import { getFinanceReport } from "@/lib/api/phase2";
import type { Features } from "@/lib/features";

import type { KpiReports, Range } from "./compute";

/** Reads the existing reports, so a KPI always equals its report. A hidden feature is not asked. */
export async function getKpiReports(range: Range, flags: Features): Promise<KpiReports> {
  const [registrations, attendance, certificates, memberships, finance, learning] =
    await Promise.all([
      getAdminReports(range),
      flags.trainerPortal ? getAttendanceReport({ ...range, category: "" }) : undefined,
      flags.certificates ? getCertificateReport(range) : undefined,
      flags.membership ? getMembershipReport(range) : undefined,
      flags.payments ? getFinanceReport(range) : undefined,
      flags.lms ? getLearningReport({ ...range, category: "", groupBy: "month" }) : undefined,
    ]);
  return { registrations, attendance, certificates, memberships, finance, learning };
}
