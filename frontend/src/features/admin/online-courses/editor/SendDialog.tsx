import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/admin/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";

export type SendError =
  | "version_conflict"
  | "in_review"
  | "not_ready"
  | "nothing_to_review"
  | "videoType"
  | "videoSize"
  | "fileType"
  | "fileSize"
  | "fileLimit"
  | "invalid"
  | "forbidden"
  | "generic";

export function SendDialogBody({
  onCancel,
  onSend,
}: {
  onCancel: () => void;
  /** Resolves to the key of an error to show here, or nothing when the dialog is done. */
  onSend: (note: string) => Promise<SendError | undefined>;
}) {
  const t = useTranslations("Admin.courseEditor");
  const [note, setNote] = useState("");
  const [error, setError] = useState<SendError | "noteRequired" | "noteTooLong">();
  const [sending, setSending] = useState(false);
  const noteError = error === "noteRequired" || error === "noteTooLong";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = note.trim();
    if (!value) return setError("noteRequired");
    if (value.length > 500) return setError("noteTooLong");
    setError(undefined);
    setSending(true);
    const failed = await onSend(value);
    setSending(false);
    if (failed) setError(failed);
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{t("send.title")}</DialogTitle>
        <DialogDescription>{t("send.text")}</DialogDescription>
      </DialogHeader>
      <FormField
        label={t("send.note")}
        hint={t("send.noteHint")}
        error={noteError ? t(`errors.${error}`) : undefined}
        required
      >
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} autoFocus />
      </FormField>
      {error && !noteError ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t(`errors.${error}`)}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="button" variant="cancel" disabled={sending} onClick={onCancel}>
          {t("send.cancel")}
        </Button>
        <Button type="submit" disabled={sending}>
          {sending ? t("send.sending") : t("send.confirm")}
        </Button>
      </DialogFooter>
    </form>
  );
}
