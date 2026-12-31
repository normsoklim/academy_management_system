import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The facts people compare courses by, side by side: a big line and a small one each. */
export function FactStrip({
  items,
  className,
}: {
  items: { label: string; value: ReactNode; note: ReactNode }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        // Hairlines between the facts, in one column, two or four: each draws its own top and left.
        "grid grid-cols-2 overflow-hidden rounded-2xl border bg-card *:-mt-px *:-ml-px *:border-t *:border-l *:border-inherit xl:grid-cols-4",
        className,
      )}
    >
      {items.map(({ label, value, note }) => (
        <div key={label} className="flex min-w-0 flex-col px-4 py-4 sm:px-5 sm:py-5">
          <dt className="sr-only">{label}</dt>
          <dd className="text-[17px] leading-snug font-bold text-balance">{value}</dd>
          <dd className="mt-1 text-[13px] leading-snug text-muted-foreground">{note}</dd>
        </div>
      ))}
    </dl>
  );
}
