"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { applyFieldErrors } from "@/features/auth/components/FormParts";

import { useLeaveGuard } from "../components/useLeaveGuard";
import { updateBatch, type AdminBatch } from "./api";
import { TextInput } from "./fields";
import { batchValues, toBatchInput, type BatchValues } from "./forms";
import { ALERT, PANEL, useFailureText, type Notice } from "./parts";
import { batchSchema, type BatchInput } from "./schema";

const resolver: Resolver<BatchValues, unknown, BatchInput> = (values, context, options) =>
  zodResolver(batchSchema)(toBatchInput(values), context, options as never);

export function DetailsForm({
  batch,
  onSaved,
}: {
  batch: AdminBatch;
  onSaved: (notice: Notice) => void;
}) {
  const t = useTranslations("Admin.batches.edit");
  const tb = useTranslations("Admin.batches");
  const failureText = useFailureText();
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<BatchValues, unknown, BatchInput>({
    resolver,
    defaultValues: batchValues(batch),
  });
  useLeaveGuard(isDirty, tb("leave"));

  const submit = handleSubmit(
    async (input) => {
      setFailure(null);
      try {
        await updateBatch(batch.id, input);
        onSaved({ message: t("saved") });
      } catch (e) {
        setFailure(applyFieldErrors(e, setError) ? tb("errors.check") : failureText(e));
      }
    },
    () => setFailure(tb("errors.check")),
  );

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className={PANEL}>
      <h2 className="text-lg font-bold">{t("title")}</h2>
      <p className="mt-1 text-[12px] text-admin-muted">{t("timeZone")}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {(["startsAt", "endsAt", "deadline"] as const).map((name) => (
          <TextInput
            key={name}
            type="datetime-local"
            label={t(name)}
            field={register(name)}
            error={errors[name]}
          />
        ))}
        <TextInput
          type="number"
          min={1}
          inputMode="numeric"
          label={t("capacity")}
          field={register("capacity", { valueAsNumber: true })}
          error={errors.capacity}
        />
        <TextInput
          className="sm:col-span-2"
          label={t("venue")}
          field={register("venue")}
          error={errors.venue}
        />
        <TextInput
          className="sm:col-span-2"
          type="url"
          label={t("meetingUrl")}
          hint={t("meetingHint")}
          field={register("meetingUrl")}
          error={errors.meetingUrl}
        />
      </div>
      {failure ? (
        <p role="alert" className={`${ALERT} mt-3`}>
          {failure}
        </p>
      ) : null}
      <Button type="submit" disabled={isSubmitting || !isDirty} className="mt-4">
        {isSubmitting ? tb("saving") : t("save")}
      </Button>
    </form>
  );
}
