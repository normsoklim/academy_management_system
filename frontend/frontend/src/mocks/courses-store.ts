import type { StoredAdminCourse } from "./admin-courses";

// Admin courses shared by handlers.ts and the Phase 2 batches (route: app/dev/mock-courses).
export const COURSE_STORE = "/dev/mock-courses";

export async function readCourses(): Promise<StoredAdminCourse[]> {
  const response = await fetch(COURSE_STORE, { cache: "no-store" });
  if (!response.ok) throw new Error("mock course store unavailable");
  return ((await response.json()) as { courses: StoredAdminCourse[] }).courses;
}

export async function writeCourses(courses: StoredAdminCourse[]) {
  const response = await fetch(COURSE_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courses }),
  });
  if (!response.ok) throw new Error("mock course store unavailable");
}
