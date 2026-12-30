"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useForm, type DefaultValues, type FieldValues, type Path } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/admin/button";
import { controlClass } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_BTN_RED, ADMIN_PANEL } from "../components/AdminPage";
import { updateSettings, type SettingsResponse } from "./api";
import type { Settings } from "./schema";

export const CARD = cn(ADMIN_PANEL, "min-w-0 rounded-[20px] px-6 py-[22px] leading-[normal]");
export const INPUT = cn(controlClass, "h-[42px] rounded-[10px] px-3 read-only:cursor-default");
export const SMALL_BTN = "h-9 px-3.5 text-[13px]";

const ERROR_KEYS = [
  "settingInvalid",
  "minAttendanceInvalid",
  "assessmentInvalid",
  "passMarkInvalid",
  "required",
  "tooLong",
  "emailInvalid",
  "percentInvalid",
  "daysInvalid",
] as const;

export function Field({
  id,
  label,
  error,
  action,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  action?: ReactNode;
  children: (props: {
    id: string;
    className: string;
    "aria-invalid": boolean | undefined;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}) {
  const t = useTranslations("Admin.settings.errors");
  const errorId = `${id}-error`;
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-semibold">
          {label}
        </label>
        {action}
      </div>
      {children({
        id,
        className: INPUT,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
      })}
      {error ? (
        <p id={errorId} className="mt-1 text-[12px] font-semibold text-destructive">
          {t(ERROR_KEYS.find((key) => key === error) ?? "settingInvalid")}
        </p>
      ) : null}
    </div>
  );
}

export type SaveStatus = "saved" | "invalid" | "forbidden" | "generic" | null;

export function Notice({ status }: { status: SaveStatus }) {
  const t = useTranslations("Admin.settings");
  if (!status) return null;
  return (
    <p
      role={status === "saved" ? "status" : "alert"}
      className={cn(
        "mt-3 rounded-[10px] px-3 py-2 text-[13px] font-semibold",
        status === "saved"
          ? "bg-status-open-soft text-status-open"
          : "bg-destructive/10 text-destructive",
      )}
    >
      {status === "saved" ? t("saved") : t(`errors.${status}`)}
    </p>
  );
}

export const failureOf = (e: unknown): SaveStatus =>
  errorStatus(e) === 401 ? null : errorStatus(e) === 403 ? "forbidden" : "generic";

/** One card's own form over part of the settings: it saves only its fields. */
export function useCardForm<I extends FieldValues, O extends Partial<Settings>>(
  schema: z.ZodType<O, I>,
  toInput: (settings: Settings) => I,
  data: SettingsResponse,
  onSaved: (next: SettingsResponse) => void,
) {
  const [status, setStatus] = useState<SaveStatus>(null);
  const [initial] = useState(() => toInput(data.settings));
  const form = useForm<I, unknown, O>({
    resolver: zodResolver(schema),
    defaultValues: initial as DefaultValues<I>,
  });

  const submit = form.handleSubmit(
    async (values) => {
      setStatus(null);
      try {
        const next = await updateSettings(values);
        onSaved(next);
        form.reset(toInput(next.settings));
        setStatus("saved");
      } catch (e) {
        const fields =
          e instanceof ApiError && e.status === 400
            ? (e.body as { errors?: Record<string, string> } | null)?.errors
            : undefined;
        if (!fields) return setStatus(failureOf(e));
        // The API names the field alone; find the group it sits in.
        for (const [field, message] of Object.entries(fields)) {
          const group = Object.entries(initial).find(
            ([, value]) => value && typeof value === "object" && field in value,
          )?.[0];
          form.setError((group ? `${group}.${field}` : field) as Path<I>, { message });
        }
        setStatus("invalid");
      }
    },
    () => setStatus("invalid"),
  );

  return {
    ...form,
    status: status === "saved" && form.formState.isDirty ? null : status,
    onSubmit: (e: React.FormEvent) => void submit(e),
    discard: () => {
      form.reset();
      setStatus(null);
    },
  };
}

export function SaveButton({ saving, label }: { saving: boolean; label: string }) {
  const t = useTranslations("Admin.settings");
  return (
    <Button type="submit" className={cn(SMALL_BTN, ADMIN_BTN_RED)} disabled={saving}>
      {saving ? t("saving") : label}
    </Button>
  );
}

export function Footer({ saving, onDiscard }: { saving: boolean; onDiscard: () => void }) {
  const t = useTranslations("Admin.settings");
  return (
    <div className="mt-5 flex justify-end gap-2">
      <Button
        type="button"
        variant="outline"
        className={cn(SMALL_BTN, ADMIN_BTN_OUTLINE)}
        disabled={saving}
        onClick={onDiscard}
      >
        {t("discard")}
      </Button>
      <SaveButton saving={saving} label={t("save")} />
    </div>
  );
}
