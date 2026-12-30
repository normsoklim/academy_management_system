import type { AdminMembership } from "./api";

const DAY = 86_400_000;
const CAMBODIA = 7 * 3_600_000;

/** Calendar day number in Cambodia time. */
const dayNumber = (time: number) => Math.floor((time + CAMBODIA) / DAY);
/** YYYY-MM-DD in Cambodia time. */
export const cambodiaDate = (time: number) => new Date(time + CAMBODIA).toISOString().slice(0, 10);

/** Days from today until the period ends; null when there is no period. */
export const daysLeft = (m: AdminMembership, now: number) =>
  m.currentPeriodEnd ? dayNumber(Date.parse(m.currentPeriodEnd)) - dayNumber(now) : null;

export const BOARD_STATUSES = ["waiting", "active", "ending", "expired", "cancelled"] as const;
export type BoardStatus = (typeof BOARD_STATUSES)[number];

/** The word the screen uses. Grace still waits for money; a member who cancelled is "ending" while paid days last. */
export function boardStatus(m: AdminMembership): BoardStatus {
  if (m.status === "pending_payment" || m.status === "grace") return "waiting";
  if (m.status === "active") return "active";
  if (m.status === "cancelled" && m.benefitActive) return "ending";
  // A cancelled membership whose paid days ran out is reported as expired, but keeps cancelledAt.
  return m.cancelledAt ? "cancelled" : "expired";
}

/** The chosen member stays even when the filter no longer lists them (e.g. after an action). */
export const selectMember = (all: AdminMembership[], rows: AdminMembership[], id: string | null) =>
  all.find((m) => m.id === id) ??
  rows.find((m) => boardStatus(m) === "active" && m.savedCents > 0) ??
  rows[0];

/** The date that matters next for this member, and what it means. */
export function nextDate(m: AdminMembership) {
  if (m.status === "pending_payment") return { note: "joined", date: m.createdAt } as const;
  const date = m.currentPeriodEnd;
  const note = (
    {
      waiting: "wasDue",
      active: "renews",
      ending: "lastDay",
      expired: "expired",
      cancelled: "ended",
    } as const
  )[boardStatus(m)];
  return { note, date } as const;
}

/** Active members renewing in the next 30 days, in weeks starting today (the last one is short). */
export function renewalWeeks(memberships: AdminMembership[], now: number) {
  const days = memberships
    .filter((m) => m.status === "active")
    .map((m) => daysLeft(m, now))
    .filter((d): d is number => d !== null);
  return [0, 7, 14, 21, 28].map((first) => {
    const last = Math.min(first + 6, 29);
    return {
      from: now + first * DAY,
      to: now + last * DAY,
      count: days.filter((d) => d >= first && d <= last).length,
    };
  });
}
