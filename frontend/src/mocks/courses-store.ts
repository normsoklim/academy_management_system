import type { StoredAdminCourse } from "./admin-courses";

import { changeStore, readStore } from "./shared-read";

// Admin courses shared by handlers.ts and the Phase 2 batches (route: app/dev/mock-courses).
export const COURSE_STORE = "/dev/mock-courses";

export async function readCourses(): Promise<StoredAdminCourse[]> {
  const saved = await readStore<{ courses: StoredAdminCourse[] }>(COURSE_STORE);
  if (!saved) throw new Error("mock course store unavailable");
  return saved.courses;
}

export async function writeCourses(courses: StoredAdminCourse[]) {
  const response = await changeStore(COURSE_STORE, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courses }),
  });
  if (!response.ok) throw new Error("mock course store unavailable");
}
