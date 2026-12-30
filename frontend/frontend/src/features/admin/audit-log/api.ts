import { apiFetch } from "@/lib/api/client";
import { fetchAllPages, queryString, type AuditEntry } from "@/lib/api/phase2";

/** Empty values are left out of the request. */
export type AuditFilters = { actorId: string; objectType: string; from: string; to: string };

const sent = (filters: AuditFilters) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value));

export const getAuditPage = (filters: AuditFilters, page: number, pageSize: number) =>
  apiFetch<{ entries: AuditEntry[]; total: number }>(
    `/audit-logs${queryString({ ...sent(filters), page, pageSize })}`,
  );

/** Every entry the filters allow, for the export. */
export const getAuditLog = (filters: AuditFilters) =>
  fetchAllPages<AuditEntry>("/audit-logs", "entries", sent(filters));
