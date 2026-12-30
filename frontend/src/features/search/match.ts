import { courses, type Course } from "../catalog/data";
import { events } from "../events/data";
import { trainers, getTrainer } from "../trainers/data";

const KHMER = /\p{Script=Khmer}/u;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every word of the query must start a word of the text ("ai" finds "AI", not "detail"), in any
// order, case ignored. Khmer is written without spaces, so a Khmer word may match anywhere.
// shortcut: scans mock data in memory; T3.3 moves course search to the API.
export function matchesAll(text: string, query: string) {
  const hay = text.toLowerCase();
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return (
    words.length > 0 &&
    words.every((w) =>
      KHMER.test(w)
        ? hay.includes(w)
        : new RegExp(`(?<![\\p{L}\\p{N}])${escape(w)}`, "u").test(hay),
    )
  );
}

export function courseText(c: Course) {
  const trainer = c.trainerId ? (getTrainer(c.trainerId)?.name ?? "") : "";
  return [
    c.title,
    c.code,
    c.summary,
    c.category,
    trainer,
    c.venue,
    c.level,
    c.mode.replace("_", " "),
    c.durationLabel,
  ].join(" ");
}

// Courses, events and trainers that match. Pages are matched by the page, from its messages.
export function searchContent(query: string) {
  return {
    courses: courses.filter((c) => matchesAll(courseText(c), query)),
    events: events.filter((e) =>
      matchesAll(
        [e.title, e.category, e.type, e.venue, e.summary, ...e.description].join(" "),
        query,
      ),
    ),
    trainers: trainers.filter((t) =>
      matchesAll(
        [
          t.name,
          t.id,
          t.category,
          t.headline,
          t.role,
          t.expertise,
          t.bio,
          ...t.credentials,
          ...t.courses.flatMap((c) => [c.code, c.title]),
        ].join(" "),
        query,
      ),
    ),
  };
}
