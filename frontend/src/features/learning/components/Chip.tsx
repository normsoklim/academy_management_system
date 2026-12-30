import { cn } from "@/lib/utils";

/** A filter button of the LMS design. */
export function Chip({
  on,
  onClick,
  className,
  children,
}: {
  on: boolean;
  onClick: () => void;
  className?: string;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-11 cursor-pointer rounded-full border px-[18px] text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring",
        on ? "border-ink bg-ink text-white" : cn("border-lms-chip hover:border-ink", className),
      )}
    >
      {children}
    </button>
  );
}
