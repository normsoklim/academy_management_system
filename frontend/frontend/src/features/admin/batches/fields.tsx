"use client";

import { useTranslations } from "next-intl";
import type { InputHTMLAttributes } from "react";
import type { FieldError, UseFormRegisterReturn } from "react-hook-form";

import { ControlField, controlClass } from "../courses/CourseParts";
import { fieldErrorKey } from "./forms";

/** One labelled input with its translated error. `field` is what `register` returns. */
export function TextInput({
  field,
  label,
  error,
  hint,
  className,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  field: UseFormRegisterReturn;
  label: string;
  error?: FieldError;
  hint?: string;
}) {
  const t = useTranslations("Admin.batches.errors");
  const id = `batch-field-${field.name}`;
  return (
    <ControlField
      id={id}
      label={label}
      hint={hint}
      error={error ? t(fieldErrorKey(error.message ?? "")) : undefined}
      className={className}
    >
      {(describedBy) => (
        <input
          id={id}
          type="text"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={controlClass}
          {...input}
          {...field}
        />
      )}
    </ControlField>
  );
}
