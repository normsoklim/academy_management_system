import { accessChanges } from "./access-changes";
import { extend } from "./learning-orders";
import { mockStore } from "./store";

/** A course the Administrator gave by hand (P3.2-09). It has its own id, apart from bought access. */
type Grant = {
  id: string;
  email: string;
  studentId: string;
  studentName: string;
  courseCode: string;
  /** Null has no end. */
  until: string | null;
};
export const accessGrants = mockStore<Grant[]>("access-grants", []);

/** What this student was given, with the extensions counted. */
export async function grantsOf(email: string) {
  const [grants, changes] = await Promise.all([accessGrants.read(), accessChanges.read()]);
  return grants
    .filter((g) => g.email === email)
    .map((g) => {
      const change = changes[g.id];
      const until = g.until && (change?.extensions ?? []).reduce(extend, g.until);
      const removed = Boolean(change?.removedAt);
      return {
        code: g.courseCode,
        until,
        removed,
        open: !removed && (!until || Date.parse(until) > Date.now()),
      };
    });
}
