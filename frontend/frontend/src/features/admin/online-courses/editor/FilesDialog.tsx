import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/admin/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { FILE_FORMAT_NAMES, fileSize } from "@/features/learning/format";
import { fetchFile, saveFile } from "@/lib/api/documents";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_CELL_LINK } from "../../components/AdminPage";
import { draftFilePath, type DraftStep } from "../api";
import { FILE_ACCEPT, fileSchema, MAX_FILES, type FieldError } from "./schema";

export type NewFile = { file: File; title: string; lessonId: string };

/** The files learners can download with one lesson (P3.1-05, P3.1-07). */
export function FilesDialogBody({
  code,
  lesson,
  name,
  readOnly,
  onRemove,
  onAdd,
}: {
  code: string;
  lesson: DraftStep;
  name: string;
  readOnly: boolean;
  onRemove: (fileId: string) => void;
  /** Resolves to true when the file was added. */
  onAdd: (file: NewFile) => Promise<boolean>;
}) {
  const t = useTranslations("Admin.courseEditor");
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  async function download(fileId: string) {
    setFailed(false);
    try {
      const { blob, name: fileName } = await fetchFile(draftFilePath(code, fileId));
      saveFile(blob, fileName ?? fileId);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle ref={heading} tabIndex={-1} className="break-words outline-none">
          {t("files.title", { title: name })}
        </DialogTitle>
        <DialogDescription>{t("files.text")}</DialogDescription>
      </DialogHeader>
      <p role="status" className="sr-only">
        {status}
      </p>
      {lesson.files.length ? (
        <ul className="border-b border-admin-line">
          {lesson.files.map((file) => (
            <li key={file.id} className="flex items-center gap-3 border-t border-admin-line py-1.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{file.title}</p>
                <p className="text-sm text-admin-muted">
                  {FILE_FORMAT_NAMES[file.format]}, {fileSize(file.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                aria-label={t("files.downloadLabel", { title: file.title })}
                className={cn(ADMIN_CELL_LINK, "min-h-11 cursor-pointer px-2")}
                onClick={() => void download(file.id)}
              >
                {t("files.download")}
              </button>
              {readOnly ? null : (
                <button
                  type="button"
                  aria-label={t("files.remove", { title: file.title })}
                  disabled={busy}
                  className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-admin-muted outline-none hover:bg-admin-soft focus-visible:ring-3 focus-visible:ring-admin-ink/25"
                  onClick={() => {
                    onRemove(file.id);
                    setStatus(t("files.removed", { title: file.title }));
                    // The row, and its button, are gone.
                    heading.current?.focus();
                  }}
                >
                  <Trash2Icon aria-hidden="true" className="size-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-admin-muted">{t("files.none")}</p>
      )}
      {failed ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t("errors.generic")}
        </p>
      ) : null}
      {readOnly ? null : lesson.files.length >= MAX_FILES ? (
        <p className="text-sm text-admin-muted">{t("errors.fileLimit")}</p>
      ) : (
        <FileForm
          busy={busy}
          onAdd={async (added) => {
            setBusy(true);
            const ok = await onAdd({ ...added, lessonId: lesson.id });
            setBusy(false);
            if (ok) setStatus(t("files.added", { title: added.title }));
            return ok;
          }}
        />
      )}
    </>
  );
}

function FileForm({
  busy,
  onAdd,
}: {
  busy: boolean;
  onAdd: (file: { file: File; title: string }) => Promise<boolean>;
}) {
  const t = useTranslations("Admin.courseEditor");
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"file" | "title", FieldError>>>({});
  const fileInput = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const result = fileSchema.safeParse({ file, title });
    setErrors(
      Object.fromEntries(
        result.error?.issues.map((i) => [i.path[0], i.message as FieldError]) ?? [],
      ),
    );
    if (!result.success || !(await onAdd(result.data))) return;
    setFile(undefined);
    setTitle("");
    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <h3 className="font-bold">{t("files.addTitle")}</h3>
      <FormField
        label={t("files.file")}
        hint={t("files.fileHint")}
        error={errors.file ? t(`errors.${errors.file}`) : undefined}
        required
      >
        <Input
          ref={fileInput}
          type="file"
          accept={FILE_ACCEPT}
          className="h-auto py-3 text-sm"
          onChange={(e) => setFile(e.target.files?.[0])}
        />
      </FormField>
      <FormField
        label={t("files.name")}
        hint={t("files.nameHint")}
        error={errors.title ? t(`errors.${errors.title}`) : undefined}
        required
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <p className="text-sm text-admin-muted">{t("files.sample")}</p>
      <Button
        type="submit"
        variant="outline"
        aria-disabled={busy}
        className={cn(ADMIN_BTN_OUTLINE, "h-11 self-start")}
      >
        {t(busy ? "saving" : "files.add")}
      </Button>
    </form>
  );
}
