"use client";

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { useFormField } from "./form-field";

export function Checkbox({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const field = useFormField(props);
  return (
    <input
      {...props}
      {...field}
      type="checkbox"
      data-slot="checkbox"
      className={cn(
        "size-4 shrink-0 cursor-pointer rounded border border-border accent-primary outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
        className,
      )}
    />
  );
}
