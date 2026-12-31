import { CATEGORY_STYLE, type CategoryCode } from "@/components/ui/category-badge";
import { cn } from "@/lib/utils";

/** The initials of a trainer, without "Dr." or "Ms.", until the API has photos. */
export function TrainerAvatar({
  name,
  category,
  className,
}: {
  name: string;
  category: CategoryCode;
  className?: string;
}) {
  const initials = name
    .replace(/^\p{L}+\.\s+/u, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full font-bold text-white",
        CATEGORY_STYLE[category].cover,
        className,
      )}
    >
      {initials}
    </span>
  );
}
