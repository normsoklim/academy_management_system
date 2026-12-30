import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { EventDateBlock } from "@/features/events/components/EventDateBlock";
import { EventDetail } from "@/features/events/components/EventDetail";
import { type AcademyEvent, events, getEvent } from "@/features/events/data";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() {
  return events.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const event = getEvent(slug);
  return event ? pageMetadata(event.title, event.summary) : {};
}

// Reading the clock must happen inside a cache scope (cacheComponents).
async function isPast(endsAt: string) {
  "use cache";
  cacheLife("hours");
  return Date.parse(endsAt) < Date.now();
}

export default async function EventPage({ params }: PageProps<"/[locale]/events/[slug]">) {
  const { slug } = await params;
  const event = getEvent(slug);
  if (!event) notFound();

  return <EventView event={event} past={await isPast(event.endsAt)} />;
}

// Sync child: useTranslations only works in non-async components.
function EventView({ event, past }: { event: AcademyEvent; past: boolean }) {
  const t = useTranslations("Events");

  return (
    <>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-14 lg:pb-20">
          <Breadcrumbs items={[{ label: t("crumb"), href: "/events" }, { label: event.title }]} />
          <div className="mt-10 grid gap-8 lg:grid-cols-[auto_1fr] lg:gap-14">
            <EventDateBlock startsAt={event.startsAt} muted={past} className="self-start" />
            <div>
              <p className="eyebrow text-brand-deep">
                {event.category} · {event.type}
                {past && (
                  <span className="ml-3 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground normal-case">
                    {t("pastBadge")}
                  </span>
                )}
              </p>
              <h1 className="mt-4 text-title">{event.title}</h1>
              <p className="mt-4 text-lg text-foreground/80 md:text-xl">{event.summary}</p>
            </div>
          </div>
        </div>
      </section>
      <EventDetail event={event} />
    </>
  );
}

// Every known page is prerendered (generateStaticParams), so blocking on params costs nothing
// and keeps a real 404 for unknown ones; Suspense would stream a 200 first.
export const instant = false;
