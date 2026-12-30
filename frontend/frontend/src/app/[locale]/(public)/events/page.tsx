import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { getTranslations } from "next-intl/server";

import { ArrowLink } from "@/components/site/ArrowLink";
import { PageHero } from "@/components/site/PageHero";
import { events } from "@/features/events/data";
import { EventCard } from "@/features/events/components/EventCard";
import { splitEvents } from "@/features/events/split";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Events");
  return pageMetadata(t("metaTitle"), t("lead"));
}

// Reading the clock must happen inside a cache scope (cacheComponents).
async function getSplit() {
  "use cache";
  cacheLife("hours");
  return splitEvents(events, Date.now());
}

export default async function EventsPage() {
  const t = await getTranslations("Events");
  const { upcoming, past } = await getSplit();

  return (
    <>
      <PageHero
        breadcrumbs={[{ label: t("crumb") }]}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        tagline={t("tagline")}
      />
      <section className="container-site py-16">
        <h2 className="text-2xl font-bold">{t("upcoming")}</h2>
        {upcoming.length ? (
          <ul className="mt-8 flex flex-col gap-5">
            {upcoming.map((e) => (
              <li key={e.slug}>
                <EventCard event={e} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-4">
            <p className="text-lg text-foreground/80">{t("noUpcoming")}</p>
            <ArrowLink href="/courses" underline>
              {t("browseCourses")}
            </ArrowLink>
          </div>
        )}
      </section>
      {past.length > 0 && (
        <section className="container-site pb-16">
          <h2 className="text-2xl font-bold">{t("past")}</h2>
          <ul className="mt-8 flex flex-col gap-5">
            {past.map((e) => (
              <li key={e.slug}>
                <EventCard event={e} past />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
