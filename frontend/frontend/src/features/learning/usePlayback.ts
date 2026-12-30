import { useCallback, useEffect, useRef, useState } from "react";

import { getLesson, saveProgress, type OnlineLesson } from "./api";
import { isNoAccess } from "./components/LearnPage";
import { mergePlayed, type Played } from "./watch";

const SAVE_EVERY = 10_000;
// A phone that was locked must not count the time in between as watched.
const LONGEST_TICK = 2;
const tenth = (seconds: number) => Math.round(seconds * 10) / 10;

/**
 * Plays a lesson and saves what was watched: every 10 seconds, on pause and on leaving (P3.3-03).
 * `saves` is false in the preview for staff.
 * shortcut: a clock stands in for the video until P3.3-02 embeds the player of the video host.
 */
export function usePlayback(loaded: OnlineLesson, saves = true) {
  const [lesson, setLesson] = useState(loaded);
  const [position, setPosition] = useState(loaded.positionSeconds);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [problem, setProblem] = useState<"unsaved" | "closed" | null>(null);
  const at = useRef(loaded.positionSeconds);
  // Played or moved since the last save. Null when there is nothing to save.
  const unsaved = useRef<Played[] | null>(null);
  const saving = useRef(false);
  const again = useRef(false);
  const { code, id, durationSeconds } = loaded;
  const unsavable = !saves || loaded.state === "free";

  const save = useCallback(
    async (leaving = false) => {
      if (unsavable) return;
      if (saving.current && !leaving) {
        again.current = true;
        return;
      }
      let played: Played[] | null = null;
      saving.current = true;
      try {
        do {
          again.current = false;
          played = unsaved.current;
          if (!played) break;
          unsaved.current = null;
          const answer = await saveProgress(
            { code, id },
            {
              positionSeconds: tenth(at.current),
              played: mergePlayed(played)
                .map(([from, to]): Played => [tenth(from), tenth(to)])
                .filter(([from, to]) => from < to),
            },
            leaving,
          );
          setProblem(null);
          setLesson((l) => ({
            ...l,
            watchedSeconds: Math.max(l.watchedSeconds, answer.watchedSeconds),
            state: answer.done ? "done" : l.state,
          }));
          // A pause or the end that came while this save was on its way.
        } while (again.current);
      } catch (e) {
        if (isNoAccess(e)) {
          setPlaying(false);
          setProblem("closed");
        } else {
          // Kept for the next save, which sends the position of that moment.
          unsaved.current = [...(played ?? []), ...(unsaved.current ?? [])];
          setProblem("unsaved");
        }
      } finally {
        saving.current = false;
      }
    },
    [code, id, unsavable],
  );

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const from = at.current;
      const seconds = Math.min(LONGEST_TICK, (now - last) / 1000);
      const to = Math.min(durationSeconds, from + seconds * speed);
      last = now;
      at.current = to;
      const parts = (unsaved.current ??= []);
      const part = parts.at(-1);
      if (part?.[1] === from) part[1] = to;
      else parts.push([from, to]);
      setPosition(to);
      if (to >= durationSeconds) setPlaying(false);
    }, 250);
    return () => clearInterval(timer);
  }, [durationSeconds, playing, speed]);

  useEffect(() => {
    // Pausing and reaching the end save at once.
    if (playing) return () => void save();
  }, [playing, save]);

  useEffect(() => {
    const timer = setInterval(() => void save(), SAVE_EVERY);
    const leave = () => void save(true);
    const hide = () => {
      if (document.visibilityState === "hidden") leave();
    };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      leave();
    };
  }, [save]);

  // A finished lesson can open the final quiz, so the API gives the new list of steps.
  const justDone = lesson.state === "done" && loaded.state === "open";
  useEffect(() => {
    if (!justDone) return;
    getLesson(code, id).then(
      ({ syllabus }) => setLesson((l) => ({ ...l, syllabus })),
      () => {}, // The lesson itself is saved; the list is right again on the next page.
    );
  }, [code, id, justDone]);

  function seek(seconds: number) {
    at.current = Math.min(durationSeconds, Math.max(0, seconds));
    unsaved.current ??= [];
    setPosition(at.current);
  }
  function toggle() {
    if (!playing && at.current >= durationSeconds) seek(0);
    setPlaying(!playing);
  }

  return { lesson, position, playing, speed, setSpeed, problem, seek, toggle };
}
