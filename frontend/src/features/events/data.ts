// Temporary event data until GET /api/events and GET /api/events/:slug are ready (T2.2).
// Fake events and venues only (CLAUDE.md "Data rules"). Events are list and detail only, no sign-up (D12).
// Content is English only: it comes from the database later, not from the messages files.
export type AcademyEvent = {
  slug: string;
  title: string;
  category: "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";
  type: string;
  startsAt: string; // ISO 8601 with the Cambodia offset (+07:00)
  endsAt: string;
  venue: string;
  summary: string;
  description: string[];
};

export const events: AcademyEvent[] = [
  {
    slug: "ai-for-small-business-seminar-2027",
    title: "AI for Small Business Owners: Open Seminar",
    category: "AI",
    type: "Seminar",
    startsAt: "2027-01-15T09:00:00+07:00",
    endsAt: "2027-01-15T11:30:00+07:00",
    venue: "Example Conference Hall, Phnom Penh",
    summary:
      "A morning of short talks and live demos on simple AI tools for everyday business tasks.",
    description: [
      "Owners and managers of small businesses see how AI tools can help with writing, planning and customer replies. Each talk ends with a short demo you can repeat at work.",
      "The seminar is open to the public. Seats are limited, so please arrive early.",
    ],
  },
  {
    slug: "tax-updates-breakfast-talk-2027",
    title: "Tax Updates 2027: Breakfast Talk",
    category: "TAX",
    type: "Talk",
    startsAt: "2027-02-05T07:30:00+07:00",
    endsAt: "2027-02-05T09:00:00+07:00",
    venue: "Example Hotel, Meeting Room 2, Phnom Penh",
    summary: "An early-morning briefing on the tax changes that matter for companies this year.",
    description: [
      "Our tax team walks through this year's main changes for companies and what to prepare before the next filing date.",
      "Breakfast is served from 7:00 AM. Bring your questions for the open session at the end.",
    ],
  },
  {
    slug: "hr-leaders-roundtable-2026",
    title: "HR Leaders Roundtable",
    category: "HR",
    type: "Roundtable",
    startsAt: "2026-11-20T14:00:00+07:00",
    endsAt: "2026-11-20T16:30:00+07:00",
    venue: "Ann & Associates Academy training room",
    summary: "HR leaders shared how they hire, train and keep good staff.",
    description: [
      "HR leaders from several sectors compared notes on hiring, onboarding and staff development.",
    ],
  },
];

export function getEvent(slug: string) {
  return events.find((e) => e.slug === slug);
}
