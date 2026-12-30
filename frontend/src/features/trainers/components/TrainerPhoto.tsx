import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

// Placeholder until trainer photos exist in the API.
export function TrainerPhoto({ name, className }: { name: string; className?: string }) {
  const t = useTranslations("Trainers");
  const label = t("photo", { name });

  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        "flex aspect-[4/5] items-center justify-center rounded-xl bg-foreground/8 p-4 text-center text-sm text-foreground/75",
        className,
      )}
    >
      <span aria-hidden="true">{label}</span>
    </div>
  );
}
