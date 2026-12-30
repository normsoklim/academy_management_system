"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ComponentProps, type ReactNode } from "react";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

const inputClass =
  "h-[50px] w-full rounded-xl border border-border bg-[#faf9f7] px-4 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";

type FieldProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  error?: string;
  labelEnd?: ReactNode;
  endAdornment?: ReactNode;
  /** Optional override so admin forms can use the admin input style. */
  inputClassName?: string;
};

// Label, input and error wired together for screen readers (InquiryForm pattern).
export function Field({
  id,
  label,
  error,
  labelEnd,
  required,
  className,
  inputClassName,
  endAdornment,
  ...input
}: FieldProps) {
  return (
    <div className={className}>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
          {required && (
            <span aria-hidden="true" className="text-destructive">
              {" "}
              *
            </span>
          )}
        </label>
        {labelEnd}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={cn(inputClassName ?? inputClass, endAdornment && "pr-12")}
          {...input}
        />
        {endAdornment}
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

// Password input with a show/hide button inside the field (login, sign-up, reset password).
export function PasswordField({
  id,
  label,
  error,
  labelEnd,
  required,
  ...input
}: Omit<FieldProps, "type" | "endAdornment">) {
  const t = useTranslations("Auth.fields");
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOffIcon : EyeIcon;

  return (
    <Field
      id={id}
      label={label}
      error={error}
      labelEnd={labelEnd}
      required={required}
      type={visible ? "text" : "password"}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={t(visible ? "hidePassword" : "showPassword")}
          aria-controls={id}
          className="absolute top-1/2 right-1.5 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <Icon aria-hidden="true" className="size-4" />
        </button>
      }
      {...input}
    />
  );
}

export function Alert({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive bg-destructive/10 p-4 text-sm"
    >
      {title && <p className="font-semibold text-destructive">{title}</p>}
      <div className={cn(title && "mt-0.5")}>{children}</div>
    </div>
  );
}

export function SubmitButton({
  busy,
  label,
  busyLabel,
}: {
  busy: boolean;
  label: string;
  busyLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex h-[52px] w-full cursor-pointer items-center justify-center rounded-full bg-primary text-[15px] font-bold text-primary-foreground shadow-[0_12px_24px_rgb(254_31_39/0.22)] transition-colors outline-none hover:bg-brand-deep focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
    >
      {busy ? busyLabel : label}
    </button>
  );
}

// Puts a 400 `{ errors: { field: key } }` onto the form fields. Returns false for any other error.
export function applyFieldErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>) {
  const errors =
    e instanceof ApiError && e.status === 400
      ? (e.body as { errors?: Record<string, string> } | null)?.errors
      : null;
  if (!errors) return false;
  for (const [field, key] of Object.entries(errors)) {
    setError(field as Path<T>, { message: key }, { shouldFocus: true });
  }
  return true;
}

/** Status of an API error, or 0 for a network failure. */
export const errorStatus = (e: unknown) => (e instanceof ApiError ? e.status : 0);
