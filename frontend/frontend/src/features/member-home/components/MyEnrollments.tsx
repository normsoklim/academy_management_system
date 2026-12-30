"use client";

import { useTranslations } from "next-intl";

import { ArrowLink } from "@/components/site/ArrowLink";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_STYLE, useCourseText } from "@/features/catalog/components/CourseParts";
import { courses } from "@/features/catalog/data";
import { getTrainer } from "@/features/trainers/data";
import { Link } from "@/i18n/navigation";
import type { StudentEnrollment } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { useMemberHome } from "./MemberHome";

const PANEL =
  "mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6";

export function MyEnrollments() {
  const t = useTranslations("MemberHome.enrollments");
  const ta = useTranslations("Account.enrollments");
  const { enrollments, retry } = useMemberHome();

  return (
    <section className="bg-cream pb-20">
      <div className="container-site">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
            <h2 className="mt-3 text-title">{t("title")}</h2>
          </div>
          <ArrowLink href="/account/enrollments" underline className="gap-2">
            {t("viewAll")}
          </ArrowLink>
        </div>

        {enrollments.status === "loading" ? (
          <div role="status" aria-label={t("loading")} className="mt-8 grid gap-5 md:grid-cols-2">
            <Skeleton className="h-60 rounded-2xl" />
            <Skeleton className="h-60 rounded-2xl" />
          </div>
        ) : enrollments.status === "error" ? (
          <div role="alert" className={PANEL}>
            <p className="font-semibold">{ta("loadErrorTitle")}</p>
            <Button type="button" variant="outline" onClick={retry}>
              {t("retry")}
            </Button>
          </div>
        ) : enrollments.data.upcoming.length === 0 ? (
          <div className={PANEL}>
            <p className="font-semibold">{t("empty")}</p>
            <Button asChild variant="outline">
              <Link href="/courses">{ta("browse")}</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-8 grid gap-5 md:grid-cols-2">
            {/* The next two; the link above has the rest. */}
            {enrollments.data.upcoming.slice(0, 2).map((e) => (
              <li key={e.reference}>
                <EnrollmentCard enrollment={e} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function EnrollmentCard({ enrollment: e }: { enrollment: StudentEnrollment }) {
  const t = useTranslations("MemberHome.enrollments");
  const ta = useTranslations("Account.enrollments");
  const text = useCourseText();
  // The enrollment does not name the trainer, so it comes from the catalog when the course is there.
  const trainerId = courses.find((c) => c.code === e.courseCode)?.trainerId;
  const trainer = trainerId ? getTrainer(trainerId)?.name : undefined;
  const style = CATEGORY_STYLE[e.category];
  // A group's seat has no total: only the organizer pays, so this is just the course fee.
  const total = typeof e.totalCents === "number" ? formatCents(e.totalCents) : null;

  return (
    <article className="flex h-full flex-col gap-3.5 rounded-2xl border border-border bg-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span
          className={cn(
            "rounded-lg px-2.5 py-1 font-mono text-sm font-bold",
            style.soft,
            style.text,
          )}
        >
          {e.courseCode}
        </span>
        <span
          className={cn(
            "rounded-full px-3 py-1 text-xs font-bold",
            e.status === "confirmed"
              ? "bg-status-open-soft text-status-open"
              : "bg-status-few-soft text-status-few",
          )}
        >
          {ta(e.status === "confirmed" ? "status.confirmed" : "status.pending")}
        </span>
      </div>
      <h3 className="text-xl font-bold">
        <Link
          href={`/courses/${e.courseCode}`}
          className="rounded outline-none hover:text-brand-deep focus-visible:ring-3 focus-visible:ring-ring"
        >
          {e.courseTitle}
        </Link>
      </h3>
      <p className="flex flex-col gap-1 text-sm text-muted-foreground">
        <span>
          {text.date(e)} · {text.time(e)}
        </span>
        <span>{[e.venue, trainer].filter(Boolean).join(" · ")}</span>
      </p>
      <dl className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
        <div>
          <dt className="text-[0.65rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">
            {t("reference")}
          </dt>
          <dd className="font-mono text-sm font-bold">{e.reference}</dd>
        </div>
        <div className="text-right">
          <dt className="text-[0.65rem] font-bold tracking-[0.12em] text-muted-foreground uppercase">
            {t(total ? "youPay" : "fee")}
          </dt>
          <dd className="font-bold">{total ?? `$${e.fee}`}</dd>
        </div>
      </dl>
    </article>
  );
}
