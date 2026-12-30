import { ChevronLeftIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export const ON_DARK = "outline-none focus-visible:ring-3 focus-visible:ring-white/70";
export const RED =
  "border-0 bg-lms-red px-[26px] text-base font-bold shadow-none hover:bg-lms-red-deep";

/** The dark bar on top of a lesson and a quiz. */
export function PlayerBar({
  href,
  back,
  title,
  children,
}: {
  href: string;
  back: string;
  title: string;
  /** Stands on the right. */
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-x-7 gap-y-2.5 rounded-[22px] bg-lms-dark text-white max-[701px]:gap-1 max-[701px]:py-1 max-[701px]:pr-4 max-[701px]:pl-1.5 min-[701px]:flex-wrap min-[701px]:justify-between min-[701px]:px-6 min-[701px]:py-3">
      <Link
        href={href}
        className={cn(
          "inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-md text-[15px] font-semibold max-[701px]:w-11 max-[701px]:justify-center",
          ON_DARK,
        )}
      >
        <ChevronLeftIcon aria-hidden="true" className="size-5" />
        <span className="max-[701px]:sr-only">{back}</span>
      </Link>
      <p className="min-w-0 truncate text-base font-bold">{title}</p>
      {children}
    </div>
  );
}
