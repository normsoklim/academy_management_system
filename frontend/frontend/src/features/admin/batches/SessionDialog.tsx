"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm, type Resolver } from "react-hook-form";

import { applyFieldErrors } from "@/features/auth/components/FormParts";

import { ActionDialog, type DialogBase } from "./ActionDialog";
import { createSession, updateSession, type AdminBatch, type Session } from "./api";
import { TextInput } from "./fields";
import { sessionValues, toSessionInput, type SessionValues } from "./forms";
import type { Notice } from "./parts";
import { sessionSchema, type SessionInput } from "./schema";

const resolver: Resolver<SessionValues, unknown, SessionInput> = (values, context, options) =>
  zodResolver(sessionSchema)(toSessionInput(values), context, options as never);

/** Adds a session, or edits `session`. */
export function SessionDialog({
  batch,
  session,
  ...dialog
}: DialogBase & { batch: AdminBatch; session?: Session }) {
  const t = useTranslations("Admin.batches.sessions");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SessionValues, unknown, SessionInput>({
    resolver,
    defaultValues: sessionValues(session),
  });

  return (
    <ActionDialog
      {...dialog}
      title={t(session ? "editTitle" : "addTitle")}
      description={t("formHint")}
      confirmLabel={t("save")}
      onError={(e) => applyFieldErrors(e, setError)}
      onConfirm={async () => {
        let notice: Notice | null = null;
        await handleSubmit(async (input) => {
          const { warnings } = session
            ? await updateSession(batch.id, session.id, input)
            : await createSession(batch.id, input);
          notice = { message: t("saved"), warnings };
        })();
        return notice;
      }}
    >
      {(["startsAt", "endsAt"] as const).map((name) => (
        <TextInput
          key={name}
          type="datetime-local"
          label={t(name)}
          field={register(name)}
          error={errors[name]}
        />
      ))}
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
    </ActionDialog>
  );
}
