import { useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";

import type { Trainer } from "../data";

export function TrainerProfile({ trainer }: { trainer: Trainer }) {
  const t = useTranslations("Trainers.profile");

  return (
    <div className="container-site space-y-12 py-16">
      <section aria-labelledby="trainer-about">
        <h2 id="trainer-about" className="text-subtitle">
          {t("about")}
        </h2>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-foreground/80">{trainer.bio}</p>
      </section>

      <section aria-labelledby="trainer-credentials">
        <h2 id="trainer-credentials" className="text-subtitle">
          {t("credentials")}
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-lg">
          {trainer.credentials.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="trainer-courses">
        <h2 id="trainer-courses" className="text-subtitle">
          {t("courses")}
        </h2>
        {trainer.courses.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {trainer.courses.map((c) => (
              <li key={c.code}>
                <ArrowLink href={`/courses/${c.code}`}>
                  <span className="font-mono">{c.code}</span> {c.title}
                </ArrowLink>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-muted-foreground">{t("noCourses")}</p>
            <ArrowLink href={`/courses?category=${trainer.category}`}>
              {t("browseCourses")}
            </ArrowLink>
          </div>
        )}
      </section>

      <ArrowLink href="/trainers">{t("allTrainers")}</ArrowLink>
    </div>
  );
}
