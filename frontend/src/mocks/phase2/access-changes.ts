import { mockStore } from "./store";

// Apart from ./course-access, so the student mocks can read it without an import cycle.
/** An extension belongs to a payment: it ends when that money goes back. Null for a seed row. */
export type Extension = { at: string; paymentId: string | null };
/** What the Administrator decided, by access id. */
export const accessChanges = mockStore<
  Record<string, { removedAt: string | null; extensions: Extension[] }>
>("access-changes", {});

/** The id of bought access. `courseCode` is null for the pass. */
export const accessId = (email: string, courseCode: string | null) =>
  `${email}:${courseCode ?? "pass"}`;
