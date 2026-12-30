"use client";

import { StarIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import type { Membership } from "@/features/membership/api";

/** The digital membership card on the account pages. Only members have one. */
export function MemberCard({ name, membership: m }: { name: string; membership: Membership }) {
  const t = useTranslations("Account.memberCard");
  const format = useFormatter();
  const date = (iso: string) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeZone: "Asia/Phnom_Penh" });
  const until = m.status === "grace" ? m.graceUntil : m.currentPeriodEnd;

  return (
    <section
      aria-label={t("label")}
      className="relative isolate flex min-h-[220px] w-full max-w-[400px] flex-col justify-between gap-8 overflow-hidden rounded-[24px] bg-linear-to-br from-white to-gold-light/45 p-6 shadow-[0_30px_60px_-32px_rgb(125_90_18/0.55)] ring-1 ring-gold ring-inset"
    >
      <StarIcon
        aria-hidden="true"
        strokeWidth={0.75}
        className="absolute -right-10 -bottom-12 -z-10 size-56 text-gold/30"
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-gold via-gold-light to-gold"
      />
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-bold">{t("academy")}</p>
        <p className="flex items-center gap-1.5 rounded-full bg-linear-to-br from-gold-light to-gold px-3 py-1 text-xs font-bold">
          <StarIcon aria-hidden="true" className="size-3 fill-ink" />
          {t("member")}
        </p>
      </div>
      <div>
        <p className="text-2xl font-bold tracking-tight break-words">{name}</p>
        <p className="mt-1 font-mono text-xs text-muted-foreground">{m.id}</p>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-sm">
          {m.startedAt ? (
            <div>
              <dt className="text-xs text-muted-foreground">{t("since")}</dt>
              <dd className="mt-0.5 font-semibold">{date(m.startedAt)}</dd>
            </div>
          ) : null}
          {until ? (
            <div>
              <dt className="text-xs text-muted-foreground">{t("until")}</dt>
              <dd className="mt-0.5 font-semibold">{date(until)}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </section>
  );
}
