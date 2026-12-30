import {
  BotIcon,
  CalculatorIcon,
  LaptopIcon,
  ScaleIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export type CategoryCode = "AI" | "LAW" | "TAX" | "HR" | "IT" | "BUS";

// Full class names so Tailwind can see them.
export const CATEGORY_STYLE = {
  AI: {
    cover: "bg-cat-ai",
    text: "text-cat-ai",
    soft: "bg-cat-ai-soft",
    dot: "bg-cat-ai",
    Icon: BotIcon,
  },
  LAW: {
    cover: "bg-cat-law",
    text: "text-cat-law",
    soft: "bg-cat-law-soft",
    dot: "bg-cat-law",
    Icon: ScaleIcon,
  },
  TAX: {
    cover: "bg-cat-tax",
    text: "text-cat-tax",
    soft: "bg-cat-tax-soft",
    dot: "bg-cat-tax",
    Icon: CalculatorIcon,
  },
  HR: {
    cover: "bg-cat-hr",
    text: "text-cat-hr",
    soft: "bg-cat-hr-soft",
    dot: "bg-cat-hr",
    Icon: UsersIcon,
  },
  IT: {
    cover: "bg-cat-it",
    text: "text-cat-it",
    soft: "bg-cat-it-soft",
    dot: "bg-cat-it",
    Icon: LaptopIcon,
  },
  BUS: {
    cover: "bg-cat-bus",
    text: "text-cat-bus",
    soft: "bg-cat-bus-soft",
    dot: "bg-cat-bus",
    Icon: TrendingUpIcon,
  },
} satisfies Record<CategoryCode, object>;

export const CATEGORY_CODES = Object.keys(CATEGORY_STYLE) as CategoryCode[];

/** Short category code only (AI, LAW, TAX, HR, IT, BUS), per the content rules. */
export function CategoryBadge({
  category,
  showDot = true,
  className,
}: {
  category: CategoryCode;
  showDot?: boolean;
  className?: string;
}) {
  const style = CATEGORY_STYLE[category];
  return (
    <span
      data-slot="category-badge"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap",
        style.soft,
        style.text,
        className,
      )}
    >
      {showDot && <span aria-hidden="true" className={cn("size-1.5 rounded-full", style.dot)} />}
      {category}
    </span>
  );
}
