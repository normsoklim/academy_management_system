import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** Decorative loading placeholder; pair with a role="status" wrapper that has an accessible label. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-pulse rounded-xl bg-secondary", className)}
      {...props}
    />
  );
}
