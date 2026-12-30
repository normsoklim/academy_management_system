"use client";

import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { useFormField } from "./form-field";
import { controlClass } from "./input";

export function Select({ className, ...props }: ComponentProps<"select">) {
  const field = useFormField(props);
  return (
    <select
      {...props}
      {...field}
      data-slot="select"
      className={cn(controlClass, "h-[50px] cursor-pointer pr-10", className)}
    />
  );
}
