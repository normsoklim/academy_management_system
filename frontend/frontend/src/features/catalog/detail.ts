// shortcut: detail content lives here until GET /api/courses/:code is ready (T3.3, wired in T3.8).
// Fake content only; English only, like data.ts. Courses without an entry hide those sections.
import { type Course, courses } from "./data";

type Detail = {
  objectives?: { title: string; text: string }[];
  agenda?: { time: string; title: string; text: string }[];
};

const AI_PRODUCTIVITY: Detail = {
  objectives: [
    {
      title: "More effective prompting",
      text: "Write prompts that return usable first drafts, and fix weak answers with follow-up instructions.",
    },
    {
      title: "Research synthesis with AI",
      text: "Load your own documents and get summaries, comparisons and cited answers from them.",
    },
    {
      title: "The document-to-deck pipeline",
      text: "Turn reports and notes into a structured slide deck in minutes instead of hours.",
    },
    {
      title: "Feedback loop: forms and data",
      text: "Collect responses with forms and let AI sort, summarise and report on them.",
    },
  ],
};

const details: Record<string, Detail> = {
  "AI2601-101": AI_PRODUCTIVITY,
  "AI2602-101": AI_PRODUCTIVITY,
  "AI2702-101": {
    agenda: [
      { time: "19:00", title: "Welcome", text: "How the session runs and how to ask questions." },
      {
        time: "19:10",
        title: "What makes a clear prompt",
        text: "Role, task, context and format, with office examples.",
      },
      {
        time: "19:50",
        title: "Prompts for writing, summaries and planning",
        text: "Live demos you can repeat the same day.",
      },
      { time: "20:15", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
  "LAW2703-101": {
    agenda: [
      {
        time: "12:00",
        title: "Welcome and how to ask questions",
        text: "Use the Q&A at any time. Questions are answered in the last part.",
      },
      {
        time: "12:05",
        title: "The clauses that carry the risk",
        text: "Payment terms, termination, liability limits and dispute resolution, with SME examples.",
      },
      {
        time: "12:35",
        title: "Red flags in supplier, lease and service agreements",
        text: "What to push back on, and when to get legal advice before signing.",
      },
      { time: "12:50", title: "Live Q&A", text: "Answers to participant questions." },
    ],
  },
};

export const getCourse = (code: string) => courses.find((c) => c.code === code);

export const getDetail = (code: string): Detail => details[code] ?? {};

// Batches of one course share category, level-part (the code after "-") and title.
export const batchesOf = (course: Course) =>
  courses
    .filter(
      (c) =>
        c.category === course.category &&
        c.title === course.title &&
        c.code.split("-")[1] === course.code.split("-")[1],
    )
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

export const otherWebinars = (course: Course, limit = 3) =>
  courses
    .filter((c) => c.mode === "online_live" && c.code !== course.code)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, limit);

// "2027-01-27T12:00:00+07:00" -> "20270127T050000Z" (UTC, the calendar formats' basic form).
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
const icsText = (s: string) => s.replace(/[\\,;]/g, (m) => `\\${m}`);

export function calendarLinks(c: Course) {
  const q = (params: Record<string, string>) => new URLSearchParams(params).toString();
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Ann & Associates Academy//Courses//EN",
    "BEGIN:VEVENT",
    `UID:${c.code}@academy.example.com`,
    `DTSTAMP:${utc(c.startsAt)}`,
    `DTSTART:${utc(c.startsAt)}`,
    `DTEND:${utc(c.endsAt)}`,
    `SUMMARY:${icsText(`${c.title} (${c.code})`)}`,
    `DESCRIPTION:${icsText(c.summary)}`,
    `LOCATION:${icsText(c.venue)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return {
    google: `https://calendar.google.com/calendar/render?${q({
      action: "TEMPLATE",
      text: `${c.title} (${c.code})`,
      dates: `${utc(c.startsAt)}/${utc(c.endsAt)}`,
      details: c.summary,
      location: c.venue,
    })}`,
    outlook: `https://outlook.live.com/calendar/0/action/compose?${q({
      subject: `${c.title} (${c.code})`,
      startdt: new Date(c.startsAt).toISOString(),
      enddt: new Date(c.endsAt).toISOString(),
      body: c.summary,
      location: c.venue,
    })}`,
    ics: `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`,
  };
}
