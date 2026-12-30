"use client";

import {
  createContext,
  useContext,
  useId,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

type FormFieldContextValue = {
  id: string;
  describedBy?: string;
  invalid: boolean;
  required?: boolean;
};

const FormFieldContext = createContext<FormFieldContextValue | null>(null);

/** Merges a control's own id/ARIA props with the surrounding FormField, if any. */
export function useFormField(props: {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
} = {}) {
  const field = useContext(FormFieldContext);
  const describedBy =
    [props["aria-describedby"], field?.describedBy].filter(Boolean).join(" ") || undefined;
  return {
    id: props.id ?? field?.id,
    "aria-describedby": describedBy,
    "aria-invalid":
      props["aria-invalid"] ?? (field?.invalid ? (true as const) : undefined),
    "aria-required": field?.required || undefined,
  };
}

export function FormField({
  id: providedId,
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <FormFieldContext.Provider
      value={{ id, describedBy, invalid: Boolean(error), required }}
    >
      <div data-slot="form-field" className={cn("flex flex-col gap-2", className)}>
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
          {required && (
            <span aria-hidden="true" className="text-destructive">
              {" "}
              *
            </span>
          )}
        </label>
        {children}
        {hint && (
          <p id={hintId} className="text-sm text-muted-foreground">
            {hint}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </FormFieldContext.Provider>
  );
}
