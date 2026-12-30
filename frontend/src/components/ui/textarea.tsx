"use client";

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { useFormField } from "./form-field";
import { controlClass } from "./input";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  const field = useFormField(props);
  return (
    <textarea
      {...props}
      {...field}
      data-slot="textarea"
      className={cn(controlClass, "min-h-28 resize-y py-3", className)}
    />
  );
}
