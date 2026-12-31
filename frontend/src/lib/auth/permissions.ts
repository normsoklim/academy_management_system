import { features, type Features } from "@/lib/features";
import type { BackendRole, BackendPermission } from "@/lib/api/client";

// ---------------------------------------------------------------------------
// Static permission table (PLAN.md / PLAN-PHASES-2-4.md). Used as the default
// and as a fallback while the backend API is still loading or unreachable.
// ---------------------------------------------------------------------------

export const STAFF_ROLES = ["trainer", "coordinator", "finance", "admin", "superadmin"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export type Role = "student" | StaffRole;

const staticPermissions = {
  // Phase 1. academy.manage: dashboard, courses, students, trainers, events, inquiries, reports
  "academy.manage": ["coordinator", "admin"],
  "courses.publish": ["admin"], // also archive and remove (D4)
  // Phase 2
  "own.pay": ["student"],
  "own.records": ["student"],
  "own.batches": ["trainer"],
  "attendance.mark": ["trainer", "coordinator", "admin"], // a trainer only for assigned batches (API)
  "batches.manage": ["coordinator", "admin"],
  "promotions.manage": ["admin"],
  "memberships.manage": ["admin"],
  "groups.manage": ["admin"],
  "finance.view": ["finance", "admin"],
  "finance.manage": ["finance"],
  "certificates.view": ["coordinator", "admin"],
  "certificates.manage": ["admin"],
  // Phase 3 (D42, proposed). A trainer only edits their own courses (API).
  "online.edit": ["trainer", "coordinator", "admin"],
  "online.review": ["coordinator", "admin"],
  "online.sale": ["admin"], // price, access period and learning pass of an online course
  "access.manage": ["admin"],
  "accounts.manage": ["admin"],
  "system.manage": ["admin"],
  // Phase 4 (D63). Opens the page only: every report behind it keeps its own permission.
  "kpi.view": ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof staticPermissions;

// ---------------------------------------------------------------------------
// Dynamic permission data fetched from the backend API.
// Backend role codes (e.g. "ADMIN", "SUPER_ADMIN") are lowercased to match the
// frontend Role type (e.g. "admin", "superadmin").
// ---------------------------------------------------------------------------

interface DynamicRole {
  id: string;
  name: string;
  code: string; // lowercased backend code
  isSystem: boolean;
  isActive: boolean;
}

/** Role codes (lowercased) fetched from GET /api/v1/roles. */
const dynamicRolesByCode = new Map<string, DynamicRole>();

/** role code → set of permission codes, from GET /api/v1/permissions/roles/:id. */
const dynamicRolePermissions = new Map<string, Set<string>>();

/** Replace the static role list with roles from the backend. */
export function setRoles(roles: BackendRole[]): void {
  dynamicRolesByCode.clear();
  for (const role of roles) {
    if (role.isActive) {
      const normalisedCode = role.code.toLowerCase().replace(/_/g, "");
      dynamicRolesByCode.set(normalisedCode, {
        id: role.id,
        name: role.name,
        code: normalisedCode,
        isSystem: role.isSystem,
        isActive: role.isActive,
      });
    }
  }
}

/** Replace the permission grants for one role from the backend. */
export function setRolePermissions(roleId: string, permissions: BackendPermission[]): void {
  const role = [...dynamicRolesByCode.values()].find((r) => r.id === roleId);
  if (!role) return;
  dynamicRolePermissions.set(role.code, new Set(permissions.map((p) => p.code)));
}

/** Clear all dynamic data so subsequent checks fall back to the static table. */
export function clearDynamicPermissions(): void {
  dynamicRolesByCode.clear();
  dynamicRolePermissions.clear();
}

/** The role codes currently known from the backend (empty until roles are fetched). */
export function dynamicRoleCodes(): string[] {
  return [...dynamicRolesByCode.keys()];
}

// ---------------------------------------------------------------------------
// Permission checks. Dynamic data from the API takes precedence; the static
// table is used for any role whose permissions have not been fetched, or when
// the API has not been called yet (for example in unit tests).
// ---------------------------------------------------------------------------

export function can(role: Role, permission: Permission) {
  if (role === "superadmin") return true;
  const perms = dynamicRolePermissions.get(role);
  if (perms !== undefined) {
    return perms.has(permission);
  }
  return (staticPermissions[permission] as readonly Role[]).includes(role);
}

/** Only staff roles may enter /admin. An unknown role from the API is not staff. */
export function isStaffRole(role: Role): role is StaffRole {
  // The super admin is always staff, regardless of whether the dynamic role
  // map has been loaded from the backend yet.
  if (role === "superadmin") return true;
  const staticCheck = (STAFF_ROLES as readonly Role[]).includes(role);
  if (dynamicRolesByCode.size > 0) {
    return dynamicRolesByCode.has(role) || staticCheck;
  }
  return staticCheck;
}

/** Roles whose accounts this person may remove. There is one Administrator, who cannot be removed (D57). */
export function removableRoles(role: Role): StaffRole[] {
  return can(role, "accounts.manage") ? ["trainer", "coordinator", "finance"] : [];
}

/** Roles this person may give a new account. Trainers get theirs by invitation instead (P2.1-08). */
export function assignableRoles(role: Role, flags: Features = features) {
  return removableRoles(role).filter(
    (target) => target !== "trainer" && (target !== "finance" || flags.payments),
  );
}
