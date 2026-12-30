"use client";

import { CheckCircle2Icon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { checkoutHref } from "@/features/checkout/api";
import { Link } from "@/i18n/navigation";

import { useCourseText } from "../../catalog/components/CourseParts";
import type { Course } from "../../catalog/data";
import type { EnrollmentResult } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";
import { features } from "@/lib/features";

// Confirmation shown after POST /api/enrollments (T4.6): reference, course, dates and next steps.
export function EnrollmentConfirmation({
  course,
  result,
  email,
  signedIn,
}: {
  course?: Course;
  result: EnrollmentResult & { courseCode: string };
  email: string;
  signedIn: boolean;
}) {
  const t = useTranslations("Enroll.done");
  const tc = useTranslations("Catalog");
  const text = useCourseText();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  const waitlist = course?.status === "waitlist";
  const format = useFormatter();
  // A paid course: the seat is only held until the payment is verified.
  const payHref = features.payments && result.payToken ? checkoutHref(result.payToken) : null;
  const holdUntil = result.holdUntil
    ? format.dateTime(new Date(result.holdUntil), {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Phnom_Penh",
      })
    : "";
  const freeLine = result.freeReference
    ? result.quote?.lines.find((l) => l.totalCents === 0 && l.courseCode !== result.courseCode)
    : undefined;
  const steps: ReactNode[] = [t(waitlist ? "nextWaitlist" : payHref ? "nextPay" : "nextEmail")];
  if (!waitlist && course?.mode === "online_live") steps.push(t("nextJoin"));
  if (result.freeReference) steps.push(t("nextFree"));
  steps.push(
    signedIn ? (
      t("nextStudent")
    ) : (
      <>
        {t("nextAccount")}{" "}
        <Link href="/register" className="font-bold text-brand-deep hover:underline">
          {t("createAccount")}
        </Link>
      </>
    ),
  );

  return (
    <section className="container-site py-12 md:py-20" aria-labelledby="confirmed-heading">
      <div className="mx-auto max-w-[760px] rounded-[28px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.08)] sm:p-9 md:p-10">
        <p className="inline-flex items-center gap-2 rounded-full bg-status-open-soft px-3.5 py-1.5 text-xs font-bold text-status-open">
          <CheckCircle2Icon aria-hidden="true" className="size-4" />
          {t("eyebrow")}
        </p>
        <h2
          id="confirmed-heading"
          ref={heading}
          tabIndex={-1}
          className="mt-4 text-title outline-none"
        >
          {t(waitlist ? "waitlistTitle" : payHref ? "payTitle" : "title")}
        </h2>
        <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
          {payHref ? t("payLead", { time: holdUntil, email }) : t("lead", { email })}
        </p>
        {payHref ? (
          <Button asChild size="lg" className="mt-6">
            <Link href={payHref}>{t("pay")}</Link>
          </Button>
        ) : null}

        <dl className="mt-7 overflow-hidden rounded-2xl border border-border bg-cream text-sm">
          <div className="border-b border-border px-5 py-4">
            <dt className="eyebrow text-muted-foreground">{t("reference")}</dt>
            <dd className="mt-1 font-mono text-2xl font-bold break-all">{result.reference}</dd>
            <p className="mt-1 text-xs text-muted-foreground">{t("referenceHint")}</p>
          </div>
          <div className="grid gap-1 px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4">
            <dt className="text-muted-foreground">{t("studentId")}</dt>
            <dd className="font-mono font-bold">{result.studentId}</dd>
          </div>
          {course && (
            <>
              <div className="grid gap-1 border-t border-border px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                <dt className="text-muted-foreground">{t("course")}</dt>
                <dd>
                  <span className="block font-semibold">{course.title}</span>
                  <span className="mt-0.5 block font-mono text-xs font-bold text-muted-foreground">
                    {course.code} · {tc(`category.${course.category}`)}
                  </span>
                </dd>
              </div>
              <div className="grid gap-1 border-t border-border px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                <dt className="text-muted-foreground">{t("schedule")}</dt>
                <dd className="font-semibold">
                  {text.date(course)}
                  <br />
                  {text.time(course)}
                </dd>
              </div>
              <div className="grid gap-1 border-t border-border px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                <dt className="text-muted-foreground">{t("venue")}</dt>
                <dd className="font-semibold">{course.venue}</dd>
              </div>
              <div className="grid gap-1 border-t border-border px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4">
                <dt className="text-muted-foreground">{t("fee")}</dt>
                <dd className="font-semibold">
                  {result.quote ? formatCents(result.quote.totalCents) : `$${course.fee}`}
                </dd>
              </div>
            </>
          )}
          {result.freeReference ? (
            <div className="grid gap-1 border-t border-border px-5 py-3.5 sm:grid-cols-[170px_1fr] sm:gap-4">
              <dt className="text-muted-foreground">{t("free")}</dt>
              <dd>
                <span className="block font-semibold">{freeLine?.title}</span>
                <span className="mt-0.5 block font-mono text-xs font-bold text-muted-foreground">
                  {t("freeReference", { reference: result.freeReference })}
                </span>
              </dd>
            </div>
          ) : null}
        </dl>

        <section className="mt-8" aria-labelledby="next-heading">
          <h3 id="next-heading" className="text-lg font-bold">
            {t("nextTitle")}
          </h3>
          <ol className="mt-4 flex flex-col gap-3">
            {steps.map((step, i) => (
              <li key={i} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-cream font-mono text-xs font-bold text-brand-deep"
                >
                  {i + 1}
                </span>
                <span className="text-sm leading-relaxed text-foreground/85">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg" variant={payHref ? "secondary" : "default"}>
            <Link href="/courses">{t("browse")}</Link>
          </Button>
          {course && (
            <Button asChild size="lg" variant="secondary">
              <Link href={`/courses/${course.code}`}>{t("viewCourse")}</Link>
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
