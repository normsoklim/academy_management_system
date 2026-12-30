import { events } from "@/features/events/data";
import type { AdminEvent } from "@/lib/api/client";

/** Soft-deleted events stay in the mock store so their slugs (shared links) stay reserved. */
export type StoredAdminEvent = AdminEvent & { deleted?: boolean };

// T5.8a mock admin events, seeded from the fake public event fixtures, IDs in creation order.
export const seedAdminEvents: StoredAdminEvent[] = events
  .toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
  .map(({ slug, title, category, type, startsAt, endsAt, venue, summary, description }, i) => ({
    id: `evt-2026-${String(i + 1).padStart(5, "0")}`,
    slug,
    title,
    category,
    type,
    startsAt,
    endsAt,
    venue,
    summary,
    description: [...description],
    createdAt: "2026-10-01T09:00:00+07:00",
    updatedAt: "2026-10-01T09:00:00+07:00",
  }));
