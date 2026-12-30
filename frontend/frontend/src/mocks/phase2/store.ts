import { http, HttpResponse, passthrough } from "msw";

import { can, type Permission } from "@/lib/auth/permissions";
import type { AuditEntry, AuditObjectType, Person } from "@/lib/api/phase2";

import { forbidden, hasActiveSession, mockUser, sessionEmail, unauthorized } from "../session";
import { seedAuditEntries } from "./audit-seed";

// Shared by every Phase 2 mock: saved values, sign-in checks, paging, reasons and the audit log.
const STORE = "/dev/mock-phase2";

export const phase2StoreHandlers = [
  http.get(STORE, () => passthrough()),
  http.put(STORE, () => passthrough()),
];

/** Changes with the seed, so an edited seed replaces the saved copy, as in store-seed.ts. */
function storeUrl(name: string, seed: unknown) {
  let hash = 0;
  for (const char of JSON.stringify(seed)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `${STORE}?name=${encodeURIComponent(`${name}:${hash}`)}`;
}

/**
 * A named list or object that survives reloads. `seed` must be the same constant on every call.
 * `linked` is a seed whose ids this store points to: a change there resets this store too.
 */
export function mockStore<T>(name: string, seed: T, linked?: unknown) {
  const url = storeUrl(name, linked === undefined ? seed : [seed, linked]);
  return {
    async read(): Promise<T> {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`mock store ${name} unavailable`);
      const { value } = (await response.json()) as { value: T | null };
      return value ?? structuredClone(seed);
    },
    async write(value: T) {
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ value }),
      });
      if (!response.ok) throw new Error(`mock store ${name} unavailable`);
    },
  };
}

type Cookies = Partial<Record<string, string>>;

/** The signed-in person, or the 401/403 to return: `if (me instanceof Response) return me;` */
export async function requirePermission(cookies: Cookies, permission: Permission) {
  if (!(await hasActiveSession(cookies))) return unauthorized();
  const me = await mockUser(sessionEmail(cookies));
  return can(me.role, permission) ? me : forbidden();
}

export const person = ({ id, name }: Person): Person => ({ id, name });

export const problem = (status: number, code: string, extra: object = {}) =>
  HttpResponse.json({ code, ...extra }, { status });
export const fieldErrors = (errors: Record<string, string>) =>
  HttpResponse.json({ errors }, { status: 400 });

/** Contract rule for `reason` and `note`: trimmed, 1 to 500 characters. Null when it is fine. */
export function textError(value: unknown, field: "reason" | "note") {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return `${field}Required`;
  return text.length > 500 ? `${field}TooLong` : null;
}

/** `page` is clamped and unknown values are ignored, as the contract says. */
export function pageOf<T>(items: T[], params: URLSearchParams) {
  const int = (key: string, fallback: number) => {
    const value = params.get(key) ?? "";
    return /^[1-9]\d{0,5}$/.test(value) ? Number(value) : fallback;
  };
  const pageSize = Math.min(int("pageSize", 20), 100);
  const page = Math.min(int("page", 1), Math.max(1, Math.ceil(items.length / pageSize)));
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export const auditStore = mockStore<AuditEntry[]>("audit-log", seedAuditEntries);

/** Every write calls this, so the change shows on the Audit log screen. Never pass contact details. */
export async function recordAudit(
  /** Null when the system does it. */
  me: AuditEntry["actor"],
  entry: {
    action: string;
    objectType: AuditObjectType;
    objectId: string;
    changes?: AuditEntry["changes"];
    reason?: string;
  },
) {
  const entries = await auditStore.read();
  const id = `aud-${String(entries.length + 1).padStart(6, "0")}`;
  const { changes = [], reason = null, ...rest } = entry;
  const actor = me && { id: me.id, name: me.name, role: me.role };
  await auditStore.write([
    { id, at: new Date().toISOString(), actor, changes, reason, ...rest },
    ...entries,
  ]);
}
