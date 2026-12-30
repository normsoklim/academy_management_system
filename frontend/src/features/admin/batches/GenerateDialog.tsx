"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, type Resolver } from "react-hook-form";

import { Checkbox } from "@/components/ui/checkbox";
import { applyFieldErrors } from "@/features/auth/components/FormParts";

import { cambodiaDay } from "../registrations/rules";
import { ActionDialog, type DialogBase } from "./ActionDialog";
import { generateSessions, type AdminBatch } from "./api";
import { TextInput } from "./fields";
import { fieldErrorKey, toGenerateInput, type GenerateValues } from "./forms";
import type { Notice } from "./parts";
import { generateSchema, type GenerateInput } from "./schema";

// The cast is for `weekdays` only: checkbox strings in the form, numbers once parsed.
const resolver: Resolver<GenerateValues, unknown, GenerateInput> = (values, context, options) =>
  zodResolver(generateSchema)(toGenerateInput(values), context, options as never) as ReturnType<
    Resolver<GenerateValues, unknown, GenerateInput>
  >;

const WEEKDAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

export function GenerateDialog({ batch, ...dialog }: DialogBase & { batch: AdminBatch }) {
  const t = useTranslations("Admin.batches.sessions");
  const tErrors = useTranslations("Admin.batches.errors");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<GenerateValues, unknown, GenerateInput>({
    resolver,
    defaultValues: {
      weekdays: [],
      startTime: "",
      endTime: "",
      from: cambodiaDay(batch.startsAt),
      to: cambodiaDay(batch.endsAt),
      topic: "",
      location: "",
      meetingUrl: "",
      replace: false,
    },
  });
  const weekdayError = errors.weekdays?.message;

  return (
    <ActionDialog
      {...dialog}
      title={t("generate")}
      description={t("generateHint")}
      confirmLabel={t("generateConfirm")}
      onError={(e) => applyFieldErrors(e, setError)}
      onConfirm={async () => {
        let notice: Notice | null = null;
        await handleSubmit(async (input) => {
          const { warnings } = await generateSessions(batch.id, input);
          notice = { message: t("generated"), warnings };
        })();
        return notice;
      }}
    >
      <fieldset aria-describedby={weekdayError ? "weekdays-error" : undefined}>
        <legend className="mb-1.5 text-[12px] font-bold">{t("weekdays")}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {WEEKDAYS.map((day) => (
            <label key={day} className="flex cursor-pointer items-center gap-1.5 text-sm">
              <Checkbox value={day} {...register("weekdays")} />
              {t(`days.${day}`)}
            </label>
          ))}
        </div>
        {weekdayError ? (
          <p id="weekdays-error" className="mt-1.5 text-sm text-destructive">
            {tErrors(fieldErrorKey(weekdayError))}
          </p>
        ) : null}
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["startTime", "endTime"] as const).map((name) => (
          <TextInput
            key={name}
            type="time"
            label={t(name)}
            field={register(name)}
            error={errors[name]}
          />
        ))}
        {(["from", "to"] as const).map((name) => (
          <TextInput
            key={name}
            type="date"
            label={t(name)}
            field={register(name)}
            error={errors[name]}
          />
        ))}
      </div>
      <TextInput label={t("topic")} field={register("topic")} error={errors.topic} />
      <TextInput
        label={t("locationField")}
        hint={t("locationHint", { venue: batch.venue })}
        field={register("location")}
        error={errors.location}
      />
      <TextInput
        type="url"
        label={t("linkField")}
        hint={t("linkHint")}
        field={register("meetingUrl")}
        error={errors.meetingUrl}
      />
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <Checkbox className="mt-0.5" {...register("replace")} />
        <span>
          {t("replace")}
          <span className="block text-[12px] text-admin-muted">{t("replaceHint")}</span>
        </span>
      </label>
    </ActionDialog>
  );
}
