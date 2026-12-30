import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { TrainerCard } from "@/features/trainers/components/TrainerCard";
import { TrainersHero } from "@/features/trainers/components/TrainersHero";
import { trainers } from "@/features/trainers/data";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Trainers");
  return pageMetadata(t("metaTitle"), t("lead"));
}

export default function TrainersPage() {
  const t = useTranslations("Trainers");

  return (
    <>
      <TrainersHero />
      <div className="container-site pt-6">
        <Breadcrumbs items={[{ label: t("crumb") }]} />
      </div>
      <div className="container-site py-16">
        {trainers.length === 0 ? (
          <p className="text-center text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul aria-label={t("listLabel")} className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {trainers.map((trainer) => (
              <li key={trainer.id}>
                <TrainerCard trainer={trainer} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
