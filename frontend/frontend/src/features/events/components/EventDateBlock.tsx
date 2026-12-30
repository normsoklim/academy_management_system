import { useFormatter } from "next-intl";

import { cn } from "@/lib/utils";

export function EventDateBlock({
  startsAt,
  muted = false,
  className,
}: {
  startsAt: string;
  muted?: boolean;
  className?: string;
}) {
  const format = useFormatter();
  const date = new Date(startsAt);

  return (
    <time
      dateTime={startsAt}
      className={cn(
        "flex w-28 shrink-0 flex-col items-center justify-center rounded-2xl px-4 py-4 text-center",
        muted ? "bg-cream text-muted-foreground" : "bg-charcoal text-white",
        className,
      )}
    >
      <span className="eyebrow">{format.dateTime(date, { weekday: "short" })}</span>
      <span className="text-5xl leading-none font-bold">
        {format.dateTime(date, { day: "numeric" })}
      </span>
      <span className="mt-1 text-xs font-semibold tracking-[0.08em] uppercase">
        {format.dateTime(date, { month: "short", year: "numeric" })}
      </span>
    </time>
  );
}
