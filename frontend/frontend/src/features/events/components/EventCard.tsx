import { ClockIcon, MapPinIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";

import type { AcademyEvent } from "../data";
import { EventDateBlock } from "./EventDateBlock";

export function EventCard({ event, past = false }: { event: AcademyEvent; past?: boolean }) {
  const t = useTranslations("Events");
  const format = useFormatter();
  const range = format.dateTimeRange(new Date(event.startsAt), new Date(event.endsAt), {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <article className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 md:flex-row md:gap-8 md:p-8">
      <EventDateBlock startsAt={event.startsAt} muted={past} />
      <div className="flex flex-1 flex-col items-start gap-3">
        <p className="eyebrow text-brand-deep">
          {event.category} · {event.type}
          {past && (
            <span className="ml-3 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground normal-case">
              {t("pastBadge")}
            </span>
          )}
        </p>
        <h3 className="text-2xl font-bold">{event.title}</h3>
        <p className="text-foreground/80">{event.summary}</p>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <ClockIcon className="size-4" aria-hidden="true" />
            {range}
          </span>
          <span className="inline-flex items-center gap-2">
            <MapPinIcon className="size-4" aria-hidden="true" />
            {event.venue}
          </span>
        </p>
        <ArrowLink href={`/events/${event.slug}`} className="mt-2">
          {t("viewDetails")}
          <span className="sr-only"> {event.title}</span>
        </ArrowLink>
      </div>
    </article>
  );
}
