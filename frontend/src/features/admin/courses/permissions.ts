import type { SessionUser } from "@/lib/api/client";

// T5.4 / D4: Coordinators create and edit drafts; Admins publish, archive and delete.
// Archived courses are read-only for everyone in Phase 1.
export type AdminCourseStatus = "draft" | "published" | "archived";
type Role = SessionUser["role"];

export function canEditCourse(role: Role, status: AdminCourseStatus) {
  if (role === "admin") return status === "draft" || status === "published";
  if (role === "coordinator") return status === "draft";
  return false;
}

export function canPublishCourse(role: Role, status: AdminCourseStatus) {
  return role === "admin" && status === "draft";
}

export function canArchiveCourse(role: Role, status: AdminCourseStatus) {
  return role === "admin" && (status === "draft" || status === "published");
}

export function canDeleteCourse(role: Role) {
  return role === "admin";
}

export function readOnlyReason(
  role: Role,
  status: AdminCourseStatus,
): "archived" | "coordinatorPublished" | "coordinatorArchived" | null {
  if (status === "archived") return role === "admin" ? "archived" : "coordinatorArchived";
  if (!canEditCourse(role, status)) return "coordinatorPublished";
  return null;
}
