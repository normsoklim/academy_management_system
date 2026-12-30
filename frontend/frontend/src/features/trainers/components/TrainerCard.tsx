import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import type { Trainer } from "../data";
import { TrainerPhoto } from "./TrainerPhoto";

export function TrainerCard({ trainer }: { trainer: Trainer }) {
  const t = useTranslations("Trainers");

  return (
    <article className="flex h-full flex-col rounded-2xl bg-card p-4 shadow-[0_20px_40px_-24px_rgb(37_36_34/0.25)]">
      <TrainerPhoto name={trainer.name} />
      <h2 className="mt-4 text-xl font-bold">{trainer.name}</h2>
      <p className="mt-1 font-semibold text-brand-deep">{trainer.headline}</p>
      <p className="mt-3 text-sm">
        <strong>{t("role")}:</strong> {trainer.role}
      </p>
      <p className="mt-2 mb-5 text-sm">
        <strong>{t("expertise")}:</strong> {trainer.expertise}
      </p>
      <Button asChild size="lg" className="mt-auto w-full">
        <Link
          href={`/trainers/${trainer.id}`}
          aria-label={t("viewProfileOf", { name: trainer.name })}
        >
          {t("viewProfile")}
        </Link>
      </Button>
    </article>
  );
}
