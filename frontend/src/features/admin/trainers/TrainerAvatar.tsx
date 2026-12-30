"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .replace(/^(Dr|Mr|Ms|Mrs)\.\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

/** Uploaded trainer photo, or initials when there is none. */
export function TrainerAvatar({
  trainer,
  className,
}: {
  trainer: { name: string; photoUrl: string | null };
  className?: string;
}) {
  const t = useTranslations("Admin.trainers");
  if (trainer.photoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- uploaded files live on storage, not in /public
      <img
        src={trainer.photoUrl}
        alt={t("form.photoAlt", { name: trainer.name || "?" })}
        className={cn("shrink-0 rounded-md object-cover", className)}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={t("noPhoto")}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-admin-line text-sm font-bold text-[#4c4944]",
        className,
      )}
    >
      <span aria-hidden="true">{initials(trainer.name)}</span>
    </span>
  );
}
