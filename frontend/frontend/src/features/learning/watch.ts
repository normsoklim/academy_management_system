/** A part of the video that was really played, from and to in seconds. */
export type Played = [from: number, to: number];

/** Joins parts that touch or overlap, so nothing counts twice. */
export function mergePlayed(parts: Played[]): Played[] {
  const merged: Played[] = [];
  for (const [from, to] of [...parts].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  return merged;
}

export const playedSeconds = (parts: Played[]) =>
  mergePlayed(parts).reduce((sum, [from, to]) => sum + to - from, 0);

/** The player offers no higher speed, and the API credits no more than this. */
export const TOP_SPEED = 1.5;

/** Adds what is new in `parts` to `credited`, `limit` seconds at most. */
export function creditPlayed(credited: Played[], parts: Played[], limit: number) {
  let total = mergePlayed(credited);
  let left = limit;
  for (const [start, end] of parts) {
    let from = start;
    for (const [a, b] of [...total, [end, end] as Played]) {
      const seconds = Math.min(a, end) - from;
      if (seconds > 0 && left > 0) {
        total = mergePlayed([...total, [from, from + Math.min(seconds, left)]]);
        left -= seconds;
      }
      from = Math.max(from, b);
    }
  }
  return total;
}
