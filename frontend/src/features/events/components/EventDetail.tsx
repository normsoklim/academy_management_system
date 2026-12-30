import { useFormatter, useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";

import type { AcademyEvent } from "../data";

export function EventDetail({ event }: { event: AcademyEvent }) {
  const t = useTranslations("Events");
  const format = useFormatter();
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);

  return (
    <div className="container-site grid gap-12 py-16 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
      <div>
        <h2 className="text-2xl font-bold">{t("about")}</h2>
        <div className="mt-5 space-y-4 text-lg leading-relaxed text-foreground/80">
          {event.description.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </div>
      <aside className="flex flex-col items-start gap-6">
        <dl className="w-full space-y-4 rounded-2xl border border-border bg-card p-6 text-sm">
          <div>
            <dt className="font-bold">{t("when")}</dt>
            <dd>
              {format.dateTime(start, { dateStyle: "full" })}
              <br />
              {format.dateTimeRange(start, end, { hour: "numeric", minute: "2-digit" })}
            </dd>
          </div>
          <div>
            <dt className="font-bold">{t("where")}</dt>
            <dd>{event.venue}</dd>
          </div>
          <div>
            <dt className="font-bold">{t("type")}</dt>
            <dd>{event.type}</dd>
          </div>
          <div>
            <dt className="font-bold">{t("category")}</dt>
            <dd>{event.category}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted-foreground">{t("noSignup")}</p>
        <ArrowLink href="/contact" underline>
          {t("askQuestion")}
        </ArrowLink>
        <ArrowLink href="/events">{t("allEvents")}</ArrowLink>
      </aside>
    </div>
  );
}
