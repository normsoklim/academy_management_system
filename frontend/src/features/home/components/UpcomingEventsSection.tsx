"use client";

import { AlertTriangleIcon, ArrowRightIcon, RefreshCwIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { ArrowLink } from "@/components/site/ArrowLink";
import { Button } from "@/components/ui/button";
import { EventDateBlock } from "@/features/events/components/EventDateBlock";
import { errorStatus } from "@/features/auth/components/FormParts";
import { Link } from "@/i18n/navigation";
import { getPublicEvents, type PublicEvent } from "@/lib/api/client";

type LoadState =
  { key: string; status: "error" } | { key: string; status: "ready"; events: PublicEvent[] };

const MAX_EVENTS = 3;

// T2.4b: next 3 upcoming events from GET /api/events, with loading, empty and error states.
export function UpcomingEventsSection() {
  const t = useTranslations("Home.upcomingEvents");
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = String(attempt);
  const state = loaded?.key === requestKey ? loaded : null;

  useEffect(() => {
    let active = true;
    getPublicEvents().then(
      ({ events }) => {
        const now = Date.now();
        const upcoming = events
          .filter((event) => Date.parse(event.startsAt) >= now)
          .toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
          .slice(0, MAX_EVENTS);
        if (active) setLoaded({ key: requestKey, status: "ready", events: upcoming });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  return (
    <section className="bg-cream py-20 md:py-24">
      <div className="container-site">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
            <h2 className="mt-3 text-title">{t("title")}</h2>
            <p className="mt-4 max-w-2xl text-muted-foreground">{t("lead")}</p>
          </div>
          <Link
            href="/events"
            className="inline-flex items-center gap-2 rounded-full text-sm font-bold underline underline-offset-4 outline-none hover:text-brand-deep focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>{t("all")}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {!state ? (
          <div role="status" aria-label={t("loading")} className="mt-12 grid gap-5 md:grid-cols-3">
            {Array.from({ length: MAX_EVENTS }).map((_, i) => (
              <div key={i} className="h-86 animate-pulse rounded-2xl bg-card" />
            ))}
          </div>
        ) : state.status === "error" ? (
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/40 bg-card p-6">
            <div className="flex items-start gap-3">
              <AlertTriangleIcon
                className="mt-0.5 size-5 shrink-0 text-destructive"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">{t("errorTitle")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("errorText")}</p>
              </div>
            </div>
            <Button type="button" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
              <RefreshCwIcon aria-hidden="true" />
              {t("retry")}
            </Button>
          </div>
        ) : state.events.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
            <p className="text-muted-foreground">{t("empty")}</p>
            <ArrowLink href="/courses" underline className="mt-4">
              {t("browse")}
            </ArrowLink>
          </div>
        ) : (
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {state.events.map((event) => (
              <li key={event.slug}>
                <EventPreview event={event} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function EventPreview({ event }: { event: PublicEvent }) {
  const t = useTranslations("Home.upcomingEvents");
  const format = useFormatter();
  const range = format.dateTimeRange(new Date(event.startsAt), new Date(event.endsAt), {
    hour: "numeric",
    minute: "2-digit",
  });

  return (
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-4">
        <EventDateBlock startsAt={event.startsAt} className="w-24 shrink-0" />
        <span className="rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">
          {event.category} · {event.type}
        </span>
      </div>
      <div className="flex flex-1 flex-col">
        <h3 className="text-xl leading-tight font-bold">
          <Link
            href={`/events/${event.slug}`}
            className="outline-none hover:text-brand-deep focus-visible:underline"
          >
            {event.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {event.summary}
        </p>
        <div className="mt-auto pt-4">
          <p className="text-xs font-semibold text-muted-foreground">
            {range} · {event.venue}
          </p>
          <ArrowLink href={`/events/${event.slug}`} className="mt-3">
            {t("view")}
            <span className="sr-only">: {event.title}</span>
          </ArrowLink>
        </div>
      </div>
    </article>
  );
}

// T2.4b
