import { CheckIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { formatCents, type Quote } from "@/lib/api/phase2";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { QuoteBreakdown } from "../../checkout/components/QuoteBreakdown";
import { CATEGORY_STYLE, StatusChip, useCourseText } from "../../catalog/components/CourseParts";
import { CoursePrice, CoursePrices } from "../../catalog/components/CoursePrice";
import type { Course } from "../../catalog/data";
import { getTrainer } from "../../trainers/data";

// The course summary beside the enrollment form; updates as the offering select changes.
export function OfferingSummary({ course, quote }: { course?: Course; quote?: Quote | null }) {
  const t = useTranslations("Enroll.summary");
  const tc = useTranslations("Catalog");
  const text = useCourseText();

  if (!course) {
    return (
      <aside
        aria-label={t("label")}
        className="rounded-[22px] border border-dashed border-[#DDD8D0] bg-card p-6 text-center lg:sticky lg:top-28"
      >
        <h2 className="text-lg font-bold">{t("emptyTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("emptyText")}</p>
        <Button asChild variant="secondary" className="mt-5">
          <Link href="/courses">{t("browse")}</Link>
        </Button>
      </aside>
    );
  }

  const style = CATEGORY_STYLE[course.category];
  const trainer = course.trainerId ? getTrainer(course.trainerId) : undefined;
  const live = course.mode === "online_live";
  const price = <CoursePrice course={course} className="text-2xl font-bold" />;

  return (
    <aside
      aria-label={t("label")}
      className="overflow-hidden rounded-[22px] border border-border bg-card shadow-[0_20px_45px_-30px_rgb(37_36_34/0.35)] lg:sticky lg:top-28"
    >
      <div
        className={cn(
          "relative overflow-hidden px-5 py-4 text-white",
          live ? "bg-charcoal" : style.cover,
        )}
      >
        <style.Icon
          aria-hidden="true"
          strokeWidth={1.5}
          className="absolute -right-4 -bottom-6 size-28 opacity-[0.16]"
        />
        <div className="relative flex items-center justify-between gap-2">
          <span
            className={cn(
              "rounded-lg bg-white px-2.5 py-1 font-mono text-[13px] font-bold",
              style.text,
            )}
          >
            {course.code}
          </span>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-bold",
              live ? "bg-primary" : "border border-white/35 bg-black/30",
            )}
          >
            {tc(`format.${course.mode}`)}
          </span>
        </div>
        <p className="relative mt-3 text-xs font-semibold tracking-[0.08em] uppercase">
          {tc(`category.${course.category}`)}
        </p>
      </div>

      <div className="p-5">
        <p className="text-xs text-muted-foreground">
          {text.level(course)} · {course.durationLabel}
        </p>
        <h2 className="mt-1.5 text-xl leading-snug font-bold">{course.title}</h2>

        <dl className="mt-4 flex flex-col gap-2.5 border-t border-border pt-4 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{t("schedule")}</dt>
            <dd className="text-right font-semibold">
              {text.date(course)}
              <br />
              {text.time(course)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{t("venue")}</dt>
            <dd className="text-right font-semibold">{course.venue}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{t("language")}</dt>
            <dd className="text-right font-semibold">{tc(`language.${course.language}`)}</dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{t("trainer")}</dt>
            <dd className="text-right font-semibold">{trainer?.name ?? tc("trainerTbc")}</dd>
          </div>
        </dl>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
          <StatusChip course={course} />
          <div className="text-right">
            <span className="text-xs text-muted-foreground">{t("fee")}</span>
            {/* With live seats on, the form's provider already has this course's price. */}
            {quote && quote.lines.length > 1 ? (
              // With a free course the course price alone (say, the member price) is not what is paid.
              <strong className="block text-2xl font-bold">{formatCents(quote.totalCents)}</strong>
            ) : features.trainerPortal ? (
              price
            ) : (
              <CoursePrices path={`/courses/${course.code}`}>{price}</CoursePrices>
            )}
          </div>
        </div>

        {quote && (quote.discountCents > 0 || quote.freeCourses.length > 0) ? (
          <div className="mt-4 border-t border-border pt-4">
            <QuoteBreakdown quote={quote} />
          </div>
        ) : null}

        {course.certificate && (
          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <CheckIcon aria-hidden="true" className="mt-px size-4 shrink-0 text-status-open" />
            {t("certificate")}
          </p>
        )}
      </div>
    </aside>
  );
}
