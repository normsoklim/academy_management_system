import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/** On/off switch. A native checkbox, so it works with a label, the keyboard and React Hook Form. */
export function Switch({ className, ...props }: Omit<ComponentProps<"input">, "type" | "role">) {
  return (
    <span className={cn("relative inline-flex h-[26px] w-[46px] shrink-0", className)}>
      <input
        type="checkbox"
        role="switch"
        className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...props}
      />
      <span
        aria-hidden="true"
        className="size-full rounded-full bg-[#8a857d] transition-colors peer-checked:bg-[#15803d] peer-focus-visible:ring-3 peer-focus-visible:ring-admin-ink/30 peer-disabled:opacity-50"
      />
      <span
        aria-hidden="true"
        className="absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-sm transition-transform peer-checked:translate-x-5"
      />
    </span>
  );
}
