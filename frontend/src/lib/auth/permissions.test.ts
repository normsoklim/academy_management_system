import { describe, expect, it } from "vitest";

import type { Features } from "@/lib/features";

import { assignableRoles, can, removableRoles, type Permission, type Role } from "./permissions";

// P2.0-08: written from the tables in PLAN.md and PLAN-PHASES-2-4.md, not from the implementation.
// "y" is a tick, "R" read-only, "-" blank.
type Cell = "y" | "R" | "-";

const flags = (on = true): Features => ({
  trainerPortal: on,
  payments: on,
  membership: on,
  promotions: on,
  certificates: on,
  system: on,
  lms: on,
  kpi: on,
  policies: on,
});

// PLAN.md, "Phase 1 roles and permissions". Columns: Visitor, Student, Coordinator, Admin.
// The first four rows (browse, guest enrollment, own profile and enrollments, link guest
// enrollments) are public or account pages with no entry in permissions.ts, so they are not here.
const phase1Roles = ["visitor" as Role, "student", "coordinator", "admin"] as const;
const phase1: [string, Permission, string][] = [
  ["Create and edit drafts, offerings", "academy.manage", "- - y y"],
  ["Publish, archive course", "courses.publish", "- - - y"],
  ["Delete course", "courses.publish", "- - - y"],
  ["Manage trainers and events", "academy.manage", "- - y y"],
  ["View and update registrations, export CSV", "academy.manage", "- - y y"],
  ["View students, export CSV", "academy.manage", "- - y y"],
  ["Basic reports", "academy.manage", "- - y y"],
  ["Read and close contact inquiries", "academy.manage", "- - y y"],
  ["Create staff accounts, assign roles", "accounts.manage", "- - - y"],
];

// PLAN-PHASES-2-4.md, "Phase 2 permissions". Columns: Student, Subscriber, Trainer, Coordinator,
// Finance, Admin. Subscriber is a student with an active membership, so it is checked
// as role "student".
const phase2Roles = ["student", "student", "trainer", "coordinator", "finance", "admin"] as const;
// [action, manage permission, view permission for rows with an R cell, cells]
const phase2: [string, Permission, Permission | null, string][] = [
  ["Pay for enrollment, join membership", "own.pay", null, "y y - - - -"],
  ["View own payments, certificates, membership", "own.records", null, "y y - - - -"],
  ["Mark attendance, enter results", "attendance.mark", null, "- - y y - y"],
  ["Batches, sessions, trainers, rosters", "batches.manage", null, "- - - y - y"],
  ["Create and edit promotions", "promotions.manage", null, "- - - - - y"],
  ["Set membership price", "memberships.manage", null, "- - - - - y"],
  ["Group registrations", "groups.manage", null, "- - - - - y"],
  ["Transfers, refunds, reconcile, reports", "finance.manage", "finance.view", "- - - - y R"],
  ["Issue and revoke certificates", "certificates.manage", "certificates.view", "- - - R - y"],
  ["Create Coordinator and Trainer accounts", "accounts.manage", null, "- - - - - y"],
  ["System settings, audit log", "system.manage", null, "- - - - - y"],
  ["KPI dashboard (D63)", "kpi.view", null, "- - - - - y"],
];

const cells = (row: string) => row.split(" ") as Cell[];

describe("Phase 1 permissions table", () => {
  it.each(phase1)("%s", (_action, permission, row) => {
    cells(row).forEach((cell, i) => {
      expect(can(phase1Roles[i], permission), phase1Roles[i]).toBe(cell === "y");
    });
  });
});

describe("Phase 2 permissions table", () => {
  it.each(phase2)("%s", (_action, manage, view, row) => {
    cells(row).forEach((cell, i) => {
      const role = phase2Roles[i];
      expect(can(role, manage), `${role} manage`).toBe(cell === "y");
      if (view) expect(can(role, view), `${role} view`).toBe(cell !== "-");
    });
  });

  it.each(["trainer", "finance"] as const)("keeps %s out of Phase 1 work", (role) => {
    expect(can(role, "academy.manage")).toBe(false);
    expect(can(role, "courses.publish")).toBe(false);
  });
});

describe("staff accounts (D57)", () => {
  it("lets the Administrator manage every other role, but never a second Administrator", () => {
    expect(assignableRoles("admin", flags())).toEqual(["coordinator", "finance"]);
    expect(assignableRoles("admin", flags(false))).toEqual(["coordinator"]);
    expect(removableRoles("admin")).toEqual(["trainer", "coordinator", "finance"]);
  });

  it.each<Role>(["student", "trainer", "coordinator", "finance"])("gives %s nothing", (role) => {
    expect(assignableRoles(role, flags())).toEqual([]);
    expect(removableRoles(role)).toEqual([]);
  });
});
