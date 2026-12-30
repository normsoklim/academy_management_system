import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { TrainerPhoto } from "@/features/trainers/components/TrainerPhoto";
import { TrainerProfile } from "@/features/trainers/components/TrainerProfile";
import { getTrainer, type Trainer, trainers } from "@/features/trainers/data";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return trainers.map((t) => ({ id: t.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/trainers/[id]">): Promise<Metadata> {
  const { id } = await params;
  const trainer = getTrainer(id);
  return trainer ? pageMetadata(trainer.name, trainer.headline) : {};
}

export default async function TrainerPage({ params }: PageProps<"/[locale]/trainers/[id]">) {
  const { id } = await params;
  const trainer = getTrainer(id);
  if (!trainer) notFound();

  return <TrainerView trainer={trainer} />;
}

// Sync child: useTranslations only works in non-async components.
function TrainerView({ trainer }: { trainer: Trainer }) {
  const t = useTranslations("Trainers");

  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-14 lg:pb-20">
          <Breadcrumbs
            items={[{ label: t("crumb"), href: "/trainers" }, { label: trainer.name }]}
          />
          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
            <TrainerPhoto name={trainer.name} className="max-w-sm" />
            <div>
              <p className="eyebrow text-brand-deep">{trainer.category}</p>
              <h1 className="mt-4 text-title">{trainer.name}</h1>
              <p className="mt-3 text-xl font-semibold text-brand-deep">{trainer.headline}</p>
              <p className="mt-4 text-lg">{trainer.role}</p>
              <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
                <dt className="font-bold">{t("profile.trainerId")}</dt>
                <dd className="font-mono">{trainer.id}</dd>
                <dt className="font-bold">{t("profile.category")}</dt>
                <dd>{trainer.category}</dd>
              </dl>
            </div>
          </div>
        </div>
      </section>
      <TrainerProfile trainer={trainer} />
    </>
  );
}

// Every known page is prerendered (generateStaticParams), so blocking on params costs nothing
// and keeps a real 404 for unknown ones; Suspense would stream a 200 first.
export const instant = false;
