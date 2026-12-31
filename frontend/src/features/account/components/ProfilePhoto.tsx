"use client";

import { ImageUpIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { AvatarPhoto } from "@/components/site/AvatarPhoto";
import { Button } from "@/components/ui/button";
import { photoProblem, PHOTO_TYPES } from "@/features/admin/trainers/schema";
import { errorStatus } from "@/features/auth/components/FormParts";
import { saveProfilePhoto, uploadProfilePhoto } from "@/lib/api/client";

type Status =
  | { kind: "idle" | "saving" | "saved" | "removed" }
  | { kind: "error"; key: "photoType" | "photoTooLarge" | "photoFailed" };

/** The student's own picture. It is saved at once, apart from the form below it. */
export function ProfilePhoto({
  initials,
  photoUrl,
  onSaved,
}: {
  initials: string;
  photoUrl: string | null;
  onSaved: (photoUrl: string | null) => void;
}) {
  const t = useTranslations("Account.profile");
  const tErrors = useTranslations("Account.errors");
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const saving = status.kind === "saving";

  // Saving disables the buttons, which drops the focus. Give it back, unless the student went on.
  useEffect(() => {
    if (status.kind === "idle" || status.kind === "saving") return;
    if (document.activeElement === document.body) inputRef.current?.focus();
  }, [status]);

  /** Without a file it removes the picture. */
  async function save(file?: File) {
    const problem = file && photoProblem(file);
    // Empty again, so the same file can be chosen a second time.
    if (inputRef.current) inputRef.current.value = "";
    if (problem) return setStatus({ kind: "error", key: problem });
    setStatus({ kind: "saving" });
    try {
      const url = file ? await uploadProfilePhoto(file) : null;
      onSaved((await saveProfilePhoto(url)).photoUrl);
      setStatus({ kind: file ? "saved" : "removed" });
    } catch (e) {
      // A 401 from our API is already redirecting to login.
      const code = errorStatus(e);
      // On a 400 the file is not really a picture, so trying it again would not help.
      if (code !== 401)
        setStatus({ kind: "error", key: code === 400 ? "photoType" : "photoFailed" });
    }
  }

  return (
    <div className="mt-5 flex flex-wrap items-center gap-5 border-b border-border pb-6">
      <span
        aria-hidden="true"
        className="relative grid size-20 shrink-0 place-items-center rounded-full bg-brand-deep text-2xl font-bold text-white"
      >
        {initials}
        <AvatarPhoto url={photoUrl} />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <div className="flex flex-wrap gap-2">
          <label
            htmlFor="profile-photo"
            className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold hover:bg-foreground/5 has-[:disabled]:cursor-default has-[:disabled]:opacity-60 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring"
          >
            <ImageUpIcon aria-hidden="true" className="size-4" />
            {photoUrl ? t("photoReplace") : t("photoChoose")}
            <input
              ref={inputRef}
              id="profile-photo"
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="sr-only"
              aria-describedby={status.kind === "error" ? "profile-photo-error" : undefined}
              aria-invalid={status.kind === "error" || undefined}
              disabled={saving}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void save(file);
              }}
            />
          </label>
          {photoUrl ? (
            <Button
              type="button"
              variant="ghost"
              className="h-11"
              disabled={saving}
              onClick={() => void save()}
            >
              <XIcon aria-hidden="true" />
              {t("photoRemove")}
            </Button>
          ) : null}
        </div>
        <p role="status" className="text-sm font-semibold not-empty:mt-1.5">
          {saving
            ? t("photoSaving")
            : status.kind === "saved"
              ? t("photoSaved")
              : status.kind === "removed"
                ? t("photoRemoved")
                : null}
        </p>
        {status.kind === "error" ? (
          <p id="profile-photo-error" role="alert" className="mt-1.5 text-sm text-destructive">
            {tErrors(status.key)}
          </p>
        ) : null}
      </div>
    </div>
  );
}
