import type { LearningCourse } from "../api";

/** Solid category colors of the LMS design. */
export const CATEGORY_BG: Record<LearningCourse["category"], string> = {
  AI: "bg-lms-ai",
  LAW: "bg-lms-law",
  TAX: "bg-lms-tax",
  HR: "bg-lms-hr",
  IT: "bg-lms-it",
  BUS: "bg-lms-bus",
};

/**
 * One bar per lesson or quiz, grouped by module. `now` marks the first step that is not done.
 * `even` gives every bar the same width instead of every module. Without a label it is decoration.
 */
export function StepTrack({
  modules,
  label,
  done,
  empty,
  now = empty,
  even,
  bar = "h-2",
  className,
}: {
  modules: LearningCourse["modules"];
  label?: string;
  done: string;
  empty: string;
  now?: string;
  even?: boolean;
  bar?: string;
  className: string;
}) {
  const current = modules.findIndex((m) => m.stepsDone < m.steps);
  return (
    <div
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={className}
    >
      {modules.map((m, i) => (
        <div
          key={i}
          className="flex flex-1 gap-[3px]"
          style={even ? { flexGrow: m.steps } : undefined}
        >
          {Array.from({ length: m.steps }, (_, step) => (
            <span
              key={step}
              className={`${bar} flex-1 rounded-[3px] ${
                step < m.stepsDone ? done : i === current && step === m.stepsDone ? now : empty
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
