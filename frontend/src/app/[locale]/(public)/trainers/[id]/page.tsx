import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { TrainerAvatar } from "@/features/trainers/components/TrainerAvatar";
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
          <div className="mt-10 flex flex-col items-start gap-6 sm:flex-row sm:gap-10">
            <TrainerAvatar
              name={trainer.name}
              category={trainer.category}
              className="size-28 text-4xl lg:size-40 lg:text-5xl"
            />
            <div className="min-w-0">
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
