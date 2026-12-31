import {
  AwardIcon,
  BadgePercentIcon,
  BarChart3Icon,
  BookOpenIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  CalendarRangeIcon,
  ClipboardListIcon,
  CreditCardIcon,
  GaugeIcon,
  GraduationCapIcon,
  IdCardIcon,
  InboxIcon,
  LayoutDashboardIcon,
  PresentationIcon,
  SettingsIcon,
  TvMinimalPlayIcon,
  KeyRoundIcon,
  UserCogIcon,
  type LucideIcon,
} from "lucide-react";

import { can, isStaffRole, type Permission, type Role } from "@/lib/auth/permissions";
import { features, type Feature, type Features } from "@/lib/features";

// T5.1, P2.0-08: admin sidebar. Each item names the permission it needs and, for Phase 2, its flag.

export type AdminNavKey =
  | "dashboard"
  | "registrations"
  | "courses"
  | "students"
  | "trainers"
  | "events"
  | "inquiries"
  | "reports"
  | "kpis"
  | "batches"
  | "my-batches"
  | "payments"
  | "memberships"
  | "promotions"
  | "certificates"
  | "online-courses"
  | "course-access"
  | "users"
  | "settings";

/** Menu categories, in the order of the sidebar. */
const NAV_GROUPS = ["people", "teaching", "online", "sales", "office"] as const;
export type AdminNavGroup = (typeof NAV_GROUPS)[number];

export type AdminNavItem = {
  key: AdminNavKey;
  /** None: it stands on its own, above the categories. */
  group?: AdminNavGroup;
  href: string;
  Icon: LucideIcon;
  permission: Permission;
  feature?: Feature;
  /** Reached from this section, so it has no menu item of its own. */
  parent?: AdminNavKey;
  /** Pages inside the section, listed under it while it is open. */
  pages?: readonly {
    key: "reconciliation" | "financeReport" | "automatic" | "groups";
    href: string;
  }[];
};

export const adminNav: readonly AdminNavItem[] = [
  { key: "dashboard", href: "/admin", Icon: LayoutDashboardIcon, permission: "academy.manage" },
  {
    key: "registrations",
    group: "people",
    href: "/admin/registrations",
    Icon: ClipboardListIcon,
    permission: "academy.manage",
  },
  {
    key: "courses",
    group: "teaching",
    href: "/admin/courses",
    Icon: BookOpenIcon,
    permission: "academy.manage",
  },
  {
    key: "batches",
    href: "/admin/batches",
    Icon: CalendarRangeIcon,
    permission: "batches.manage",
    feature: "trainerPortal",
    parent: "courses",
  },
  {
    key: "students",
    group: "people",
    href: "/admin/students",
    Icon: GraduationCapIcon,
    permission: "academy.manage",
  },
  {
    key: "trainers",
    group: "teaching",
    href: "/admin/trainers",
    Icon: PresentationIcon,
    permission: "academy.manage",
  },
  {
    key: "events",
    group: "teaching",
    href: "/admin/events",
    Icon: CalendarDaysIcon,
    permission: "academy.manage",
  },
  {
    key: "inquiries",
    group: "people",
    href: "/admin/inquiries",
    Icon: InboxIcon,
    permission: "academy.manage",
  },
  {
    key: "reports",
    group: "office",
    href: "/admin/reports",
    Icon: BarChart3Icon,
    permission: "academy.manage",
  },
  {
    key: "kpis",
    group: "office",
    href: "/admin/kpis",
    Icon: GaugeIcon,
    permission: "kpi.view",
    feature: "kpi",
  },
  {
    key: "my-batches",
    group: "teaching",
    href: "/admin/my-batches",
    Icon: CalendarCheckIcon,
    permission: "own.batches",
    feature: "trainerPortal",
  },
  {
    key: "payments",
    group: "sales",
    href: "/admin/payments",
    Icon: CreditCardIcon,
    permission: "finance.view",
    feature: "payments",
    pages: [
      { key: "reconciliation", href: "/admin/payments/reconciliation" },
      { key: "financeReport", href: "/admin/payments/reports" },
    ],
  },
  {
    key: "memberships",
    group: "sales",
    href: "/admin/memberships",
    Icon: IdCardIcon,
    permission: "memberships.manage",
    feature: "membership",
  },
  {
    key: "promotions",
    group: "sales",
    href: "/admin/promotions",
    Icon: BadgePercentIcon,
    permission: "promotions.manage",
    feature: "promotions",
    pages: [
      { key: "automatic", href: "/admin/promotions/automatic" },
      { key: "groups", href: "/admin/promotions/groups" },
    ],
  },
  {
    key: "certificates",
    group: "teaching",
    href: "/admin/certificates",
    Icon: AwardIcon,
    permission: "certificates.view",
    feature: "certificates",
  },
  {
    key: "online-courses",
    group: "online",
    href: "/admin/online-courses",
    Icon: TvMinimalPlayIcon,
    permission: "online.edit",
    feature: "lms",
  },
  {
    key: "course-access",
    group: "online",
    href: "/admin/course-access",
    Icon: KeyRoundIcon,
    permission: "access.manage",
    feature: "lms",
  },
  {
    key: "users",
    group: "office",
    href: "/admin/users",
    Icon: UserCogIcon,
    permission: "accounts.manage",
  },
  {
    key: "settings",
    group: "office",
    href: "/admin/settings",
    Icon: SettingsIcon,
    permission: "system.manage",
    feature: "system",
  },
];

const canOpen = (item: AdminNavItem, role: Role, flags: Features) =>
  can(role, item.permission) && (!item.feature || flags[item.feature]);

/** Sidebar items visible to a role. */
export function visibleNavItems(role: Role, flags: Features = features) {
  return adminNav.filter((item) => !item.parent && canOpen(item, role, flags));
}

/** The same items by category. A category with one item gets no heading (`group` is null). */
export function navSections(role: Role, flags: Features = features) {
  const items = visibleNavItems(role, flags);
  return [undefined, ...NAV_GROUPS]
    .map((group) => ({ group, items: items.filter((item) => item.group === group) }))
    .filter((section) => section.items.length > 0)
    .map(({ group, items }) => ({ group: (items.length > 1 && group) || null, items }));
}

/** Matched sidebar item for a pathname, including future detail routes (e.g. /admin/courses/123). */
export function activeNavItem(pathname: string) {
  return (
    adminNav.find((item) =>
      item.href === "/admin"
        ? pathname === "/admin" || pathname === "/admin/"
        : pathname === item.href || pathname.startsWith(`${item.href}/`),
    ) ?? null
  );
}

/** Blocks a section the role may not use, or whose feature is off, even by typing the URL. */
export function canAccessAdminPath(role: Role, pathname: string, flags: Features = features) {
  if (!isStaffRole(role)) return false;
  const item = activeNavItem(pathname);
  return !item || canOpen(item, role, flags);
}
