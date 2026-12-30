import type { AcademyEvent } from "./data";

// Past = ended before `now`. Upcoming soonest first, past most recent first.
export function splitEvents(events: AcademyEvent[], now: number) {
  const start = (e: AcademyEvent) => Date.parse(e.startsAt);
  const upcoming = events
    .filter((e) => Date.parse(e.endsAt) >= now)
    .sort((a, b) => start(a) - start(b));
  const past = events.filter((e) => Date.parse(e.endsAt) < now).sort((a, b) => start(b) - start(a));
  return { upcoming, past };
}
