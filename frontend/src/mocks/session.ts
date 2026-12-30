import { HttpResponse } from "msw";
import type { ZodType } from "zod";

import { can, type Permission } from "@/lib/auth/permissions";

import type { MockStaffAccount } from "./staff";

// Who is signed in, and the error answers every mock endpoint shares. Used by handlers.ts and phase2/.

// 400 with the first error per field, the shape the forms map onto fields.
export async function invalid(schema: ZodType, request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (parsed.success) return null;
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues)
    errors[String(issue.path[0] ?? "form")] ??= issue.message;
  return HttpResponse.json({ errors }, { status: 400 });
}

// Staff accounts (T5.2) live in the dev-only mock store (/dev/mock-staff) so accounts created
// in the Users screen work across tabs, reloads and private windows on this dev server.
export const STAFF_STORE = "/dev/mock-staff";
export const studentUser = (email: string) => ({
  id: "STU-2026-00003",
  name: "SOK Malis",
  email,
  role: "student" as const,
});

type StaffStoreData = { users?: MockStaffAccount[]; deletedEmails?: string[] };

async function fetchStaffStore(): Promise<{
  accounts: MockStaffAccount[];
  deletedEmails: string[];
}> {
  try {
    const response = await fetch(STAFF_STORE, { cache: "no-store" });
    if (!response.ok) return { accounts: [], deletedEmails: [] };
    const data = (await response.json()) as StaffStoreData;
    return { accounts: data.users ?? [], deletedEmails: data.deletedEmails ?? [] };
  } catch {
    return { accounts: [], deletedEmails: [] };
  }
}

export const fetchStaffAccounts = async () => (await fetchStaffStore()).accounts;

export const findStaffAccount = async (email: string) =>
  (await fetchStaffAccounts()).find((account) => account.email === email.trim().toLowerCase());

// Deleted staff accounts lose their sessions and can no longer sign in.
export async function isDeletedStaffEmail(email: string) {
  const trimmed = email.trim().toLowerCase();
  const { accounts, deletedEmails } = await fetchStaffStore();
  return deletedEmails.includes(trimmed) && !accounts.some((account) => account.email === trimmed);
}

export async function mockUser(email: string) {
  const staff = await findStaffAccount(email);
  if (staff) {
    return { id: staff.id, name: staff.name, email: staff.email, role: staff.role };
  }
  return studentUser(email);
}

export const hasSession = (cookies: Partial<Record<string, string>>) =>
  Boolean(cookies.aa_access && cookies.aa_refresh);
export const sessionEmail = (cookies: Partial<Record<string, string>>) =>
  decodeURIComponent(cookies.aa_refresh ?? "");
export const hasActiveSession = async (cookies: Partial<Record<string, string>>) =>
  hasSession(cookies) && !(await isDeletedStaffEmail(sessionEmail(cookies)));

/**
 * For endpoints a guest may also use: an expired sign-in is not a guest. The 401 makes apiFetch
 * renew the session and ask again, so a member keeps the member price.
 */
export const sessionExpired = (cookies: Partial<Record<string, string>>) =>
  Boolean(cookies.aa_refresh && !cookies.aa_access);

export const unauthorized = () => HttpResponse.json({ code: "unauthorized" }, { status: 401 });

/**
 * The API has one address for a staff list and the public one. Staff get theirs on the admin pages;
 * a staff handler that returns nothing leaves the answer to the public handler after it.
 */
export async function wantsStaffList(
  cookies: Partial<Record<string, string>>,
  permission: Permission,
) {
  if (typeof location !== "undefined" && !location.pathname.startsWith("/admin")) return false;
  const role = await staffRole(cookies);
  return role !== "signed_out" && can(role, permission);
}

export const forbidden = () => HttpResponse.json({ code: "forbidden" }, { status: 403 });
export async function staffRole(cookies: Partial<Record<string, string>>) {
  if (!(await hasActiveSession(cookies))) return "signed_out" as const;
  return (await mockUser(sessionEmail(cookies))).role;
}
