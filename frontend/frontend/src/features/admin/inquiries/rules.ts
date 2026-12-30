import { inquiryTopics } from "@/features/contact/schema";

export const INQUIRY_STATUSES = ["open", "closed"] as const;
export const INQUIRY_TOPICS = inquiryTopics;

export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];
export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

export type InquiryFilters = {
  status: InquiryStatus | "";
  topic: InquiryTopic | "";
};

/** Reads filters from a URL query; unknown values are dropped. */
export function parseInquiryFilters(params: URLSearchParams): InquiryFilters {
  const status = params.get("status") as InquiryStatus;
  const topic = params.get("topic") as InquiryTopic;
  return {
    status: INQUIRY_STATUSES.includes(status) ? status : "",
    topic: INQUIRY_TOPICS.includes(topic) ? topic : "",
  };
}

export function matchesInquiryFilters(
  inquiry: { status: InquiryStatus; topic: InquiryTopic },
  filters: InquiryFilters,
) {
  return (
    (!filters.status || inquiry.status === filters.status) &&
    (!filters.topic || inquiry.topic === filters.topic)
  );
}

/** Staff can close an open inquiry or reopen a closed one; setting the same status is invalid. */
export const canSetInquiryStatus = (current: InquiryStatus, next: InquiryStatus) =>
  next !== current;

/** Single-line excerpt for the inbox table; collapses line breaks. */
export function messagePreview(message: string, maxLength = 88) {
  const normalized = message.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

const DAY_MS = 86_400_000;
/** Cambodia is UTC+7 all year, so shifting a time lets the UTC getters read the local clock. */
const CAMBODIA_MS = 7 * 3_600_000;
const localDay = (ms: number) => Math.floor((ms + CAMBODIA_MS) / DAY_MS);
/** 1 January 1970 was a Thursday. */
const isWeekend = (day: number) => (day + 4) % 7 === 0 || (day + 4) % 7 === 6;

/**
 * When the public "1 business day" reply promise runs out (Monday to Friday, Cambodia time).
 * A weekend message starts counting on Monday at 00:00.
 * shortcut: public holidays count as business days; add them when the backend has a calendar.
 */
export function replyDueAt(createdAt: string) {
  let start = Date.parse(createdAt) + CAMBODIA_MS;
  let day = Math.floor(start / DAY_MS);
  if (isWeekend(day)) {
    while (isWeekend(day)) day += 1;
    start = day * DAY_MS;
  }
  let due = start + DAY_MS;
  while (isWeekend(Math.floor(due / DAY_MS))) due += DAY_MS;
  return due - CAMBODIA_MS;
}

export const isOverdue = (inquiry: { status: InquiryStatus; createdAt: string }, now: number) =>
  inquiry.status === "open" && now > replyDueAt(inquiry.createdAt);

/** Share (0 to 100) of inquiries closed this month that met the promise; null when none closed. */
export function answeredInTime(
  inquiries: { createdAt: string; closedAt: string | null }[],
  now: number,
) {
  const month = (ms: number) => new Date(ms + CAMBODIA_MS).toISOString().slice(0, 7);
  const closed = inquiries.filter(
    (i) => i.closedAt && month(Date.parse(i.closedAt)) === month(now),
  );
  if (!closed.length) return null;
  const inTime = closed.filter((i) => Date.parse(i.closedAt!) <= replyDueAt(i.createdAt));
  return Math.round((inTime.length / closed.length) * 100);
}

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Phnom_Penh", ...options });
const clock = format({ hour: "2-digit", minute: "2-digit" });
const weekday = format({ weekday: "short" });
const dayMonth = format({ day: "numeric", month: "short" });
const fullDate = format({ day: "numeric", month: "short", year: "numeric" });

/** "08:55" today (flagged), "Tue 14:02" within the last week, then "11 Dec" (with year if older). */
export function receivedAt(iso: string, now: number) {
  const ms = Date.parse(iso);
  const age = localDay(now) - localDay(ms);
  if (age === 0) return { today: true, text: clock.format(ms) };
  if (age > 0 && age < 7)
    return { today: false, text: `${weekday.format(ms)} ${clock.format(ms)}` };
  const year = (t: number) => new Date(t + CAMBODIA_MS).getUTCFullYear();
  return { today: false, text: (year(ms) === year(now) ? dayMonth : fullDate).format(ms) };
}

/** "Tue 15 Dec, 15:20", for the overdue warning. */
export const dueLabel = (ms: number) =>
  `${weekday.format(ms)} ${dayMonth.format(ms)}, ${clock.format(ms)}`;

/** The first line of a message stands in for a subject, which the contact form does not have. */
export function subjectOf(message: string, maxLength = 60) {
  const line = messagePreview(message.trim().split("\n")[0], Infinity);
  if (line.length <= maxLength) return line;
  // Cut between words; text with no late space (Khmer) is cut at the limit.
  const space = line.lastIndexOf(" ", maxLength - 1);
  return `${line.slice(0, space > maxLength / 2 ? space : maxLength - 1).trimEnd()}…`;
}

/** mailto: link that opens the staff member's own email app; nothing is sent by the site. */
export function mailtoHref(email: string, subject: string, body: string) {
  const to = encodeURIComponent(email).replace("%40", "@");
  const text = encodeURIComponent(body.replace(/\r?\n/g, "\r\n"));
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${text}`;
}
