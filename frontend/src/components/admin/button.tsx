import type { ComponentProps } from "react";

import { Button as BaseButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Site button (a full pill) in the admin colors, without the glow. */
export function Button({ className, ...props }: ComponentProps<typeof BaseButton>) {
  return (
    <BaseButton
      className={cn(
        "shadow-none",
        (props.variant ?? "default") === "default" &&
          "bg-admin-ink text-white hover:bg-black focus-visible:ring-admin-ink/30",
        className,
      )}
      {...props}
    />
  );
}
