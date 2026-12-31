import { describe, expect, it } from "vitest";

import { STAFF_ROLES, type Role } from "@/lib/auth/permissions";
import type { Features } from "@/lib/features";

import { activeNavItem, adminNav, canAccessAdminPath, navSections, visibleNavItems } from "./nav";

const flags = (on: boolean): Features => ({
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
const off = flags(false);
const on = flags(true);

const keys = (role: Role, features: Features) =>
  visibleNavItems(role, features).map((item) => item.key);

const academy = [
  "dashboard",
  "registrations",
  "courses",
  "students",
  "trainers",
  "events",
  "inquiries",
  "reports",
];

describe("admin nav", () => {
  it.each([
    ["admin", [...academy, "users"]],
    ["coordinator", academy],
    ["finance", []],
    ["trainer", []],
  ] as const)("shows the Phase 1 menu to %s with every flag off", (role, expected) => {
    expect(keys(role, off)).toEqual(expected);
  });

  it.each([
    [
      "admin",
      [
        ...academy,
        "kpis",
        "payments",
        "memberships",
        "promotions",
        "certificates",
        "online-courses",
        "course-access",
        "users",
        "settings",
      ],
    ],
    ["coordinator", [...academy, "certificates", "online-courses"]],
    ["finance", ["payments"]],
    ["trainer", ["my-batches", "online-courses"]],
  ] as const)("shows %s its sections with every flag on", (role, expected) => {
    expect(keys(role, on)).toEqual(expected);
  });

  it("puts every item in one category, and gives a short menu no headings", () => {
    const groups = (role: Role, features: Features) =>
      navSections(role, features).map((s) => [s.group, s.items.map((item) => item.key)]);
    expect(groups("admin", on)).toEqual([
      [null, ["dashboard"]],
      ["people", ["registrations", "students", "inquiries"]],
      ["teaching", ["courses", "trainers", "events", "certificates"]],
      ["online", ["online-courses", "course-access"]],
      ["sales", ["payments", "memberships", "promotions"]],
      ["office", ["reports", "kpis", "users", "settings"]],
    ]);
    expect(groups("trainer", on)).toEqual([
      [null, ["my-batches"]],
      [null, ["online-courses"]],
    ]);
    for (const role of STAFF_ROLES)
      for (const features of [off, on])
        expect(
          navSections(role, features)
            .flatMap((s) => s.items.map((item) => item.key))
            .sort(),
        ).toEqual([...keys(role, features)].sort());
  });

  it.each<Role>(["student", "visitor" as Role])("gives %s nothing", (role) => {
    expect(keys(role, on)).toEqual([]);
    for (const { href } of adminNav) expect(canAccessAdminPath(role, href, on)).toBe(false);
    expect(canAccessAdminPath(role, "/admin/unknown", on)).toBe(false);
  });

  it("matches the active section for list, detail and unknown paths", () => {
    expect(activeNavItem("/admin")?.key).toBe("dashboard");
    expect(activeNavItem("/admin/courses")?.key).toBe("courses");
    expect(activeNavItem("/admin/courses/42")?.key).toBe("courses");
    expect(activeNavItem("/admin/unknown")).toBeNull();
  });

  it("allows a typed URL only for the sections in the role's menu", () => {
    for (const features of [off, on]) {
      for (const role of STAFF_ROLES) {
        const menu = keys(role, features);
        for (const { key, href, parent } of adminNav) {
          if (parent) continue;
          expect(canAccessAdminPath(role, href, features), `${role} ${href}`).toBe(
            menu.includes(key),
          );
        }
      }
    }
  });

  it("keeps batch pages out of the menu but still guards them", () => {
    const path = "/admin/batches/1";
    for (const role of STAFF_ROLES) {
      expect(keys(role, on)).not.toContain("batches");
      expect(canAccessAdminPath(role, path, on), role).toBe(
        role === "admin" || role === "coordinator" || role === "superadmin",
      );
      expect(canAccessAdminPath(role, path, off), role).toBe(false);
    }
  });

  it("blocks a typed URL without the permission or with the flag off", () => {
    expect(canAccessAdminPath("coordinator", "/admin/users", off)).toBe(false);
    expect(canAccessAdminPath("coordinator", "/admin/payments", on)).toBe(false);
    expect(canAccessAdminPath("finance", "/admin/payments/1", off)).toBe(false);
    expect(canAccessAdminPath("finance", "/admin/payments/1", on)).toBe(true);
    expect(canAccessAdminPath("admin", "/admin/settings", on)).toBe(true);
    expect(canAccessAdminPath("admin", "/admin/settings", off)).toBe(false);
  });
});
