import { ClockIcon } from "lucide-react";
import { useFormatter } from "next-intl";
import type { ReactNode, RefObject } from "react";

export const CARD =
  "rounded-[24px] border border-border bg-card p-6 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-8";

export type HeadingRef = RefObject<HTMLHeadingElement | null>;

export function Heading({ headingRef, children }: { headingRef: HeadingRef; children: ReactNode }) {
  return (
    <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold outline-none">
      {children}
    </h2>
  );
}

/** When the hold ends, in Cambodia time. `message` puts the time into a sentence. */
export function Deadline({ at, message }: { at: string; message: (time: string) => string }) {
  const format = useFormatter();
  const time = format.dateTime(new Date(at), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Phnom_Penh",
  });
  return (
    <p className="mt-4 flex items-start gap-2.5 rounded-2xl bg-cream px-4 py-3 text-left text-sm font-semibold">
      <ClockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-deep" />
      {message(time)}
    </p>
  );
}

export function Failure({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="mt-4 rounded-xl border border-destructive bg-destructive/10 p-4 text-left text-sm font-semibold text-destructive"
    >
      {children}
    </p>
  );
}
