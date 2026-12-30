"use client";

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { useFormField } from "./form-field";

export const controlClass =
  "w-full rounded-xl border border-border bg-[#faf9f7] px-4 text-[15px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive";

export function Input({ className, ...props }: ComponentProps<"input">) {
  const field = useFormField(props);
  return (
    <input
      {...props}
      {...field}
      data-slot="input"
      className={cn(controlClass, "h-[50px]", className)}
    />
  );
}
