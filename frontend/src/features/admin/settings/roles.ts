import { can, type Permission, type Role } from "@/lib/auth/permissions";

export const ROLES: Exclude<Role, "superadmin">[] = [
  "admin",
  "coordinator",
  "finance",
  "trainer",
  "student",
];

type Grant = { full: Permission; view?: Permission; own?: Permission[] };

// The columns of the Roles & access table, each read from the permission table.
export const AREAS = {
  site: { full: "academy.manage" },
  courses: { full: "academy.manage", own: ["own.batches"] },
  registrations: { full: "academy.manage", own: ["own.batches", "own.records"] },
  payments: { full: "finance.manage", view: "finance.view", own: ["own.pay"] },
  certificates: { full: "certificates.manage", view: "certificates.view", own: ["own.records"] },
  reports: { full: "academy.manage", view: "finance.view" },
  users: { full: "accounts.manage" },
} satisfies Record<string, Grant>;
export type Area = keyof typeof AREAS;

export function access(role: Role, area: Area) {
  const { full, view, own }: Grant = AREAS[area];
  if (can(role, full)) return "full";
  if (view && can(role, view)) return "view";
  return own?.some((permission) => can(role, permission)) ? "own" : "none";
}
