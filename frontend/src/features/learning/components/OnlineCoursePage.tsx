"use client";

import { CheckIcon, LockIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback } from "react";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { getOnlineCourse, type OnlineCourse } from "../api";
import { clock, listOf, price, useLength, useShortDate } from "../format";
import { isStarted, stepHref } from "../steps";
import { LearnPage } from "./LearnPage";
import { CATEGORY_BG } from "./StepTrack";

const LINK =
  "inline-flex min-h-11 items-center rounded-md text-[15px] underline underline-offset-3 outline-none focus-visible:ring-3 focus-visible:ring-ring";
const RED_LINK = cn(LINK, "font-bold text-lms-red-deep hover:text-lms-red");

// LMS design screen 3 (P3.1-08): what is in an online course, and how to open it.
export function OnlineCoursePage() {
  const t = useTranslations("Learn.course");
  const { code } = useParams<{ code: string }>();
  const load = useCallback(() => getOnlineCourse(decodeURIComponent(code)), [code]);
  return (
    <>
      <Link href="/learn/library" className={cn(LINK, "font-semibold")}>
        {t("back")}
      </Link>
      <div className="mt-3">
        <LearnPage
          title={t("title")}
          load={load}
          skeleton={<CourseSkeleton />}
          missing={{ title: t("missingTitle"), text: t("missingText") }}
        >
          {(course) => (
            <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
              <div className="min-w-0 flex-[999_1_640px] max-[701px]:basis-full">
                <Intro course={course} />
                <Syllabus key={course.code} course={course} />
              </div>
              <Offer course={course} />
            </div>
          )}
        </LearnPage>
      </div>
    </>
  );
}

function Intro({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const tLevel = useTranslations("Catalog.levelName");
  const length = useLength();
  const facts = [
    [t("level"), tLevel(course.level)],
    [t("length"), `${t("lessons", { count: course.lessons })}, ${length(course.durationSeconds)}`],
    [
      t("language"),
      [
        t(`languages.${course.language}`),
        ...course.captions.map((c) => t("captions", { language: t(`languages.${c}`) })),
      ].join(", "),
    ],
    [t("certificate"), t(course.certificate ? (course.finalQuiz ? "afterFinal" : "yes") : "no")],
  ];
  return (
    <>
      <h1 className="text-[52px] leading-[1.08] font-bold tracking-[-1.1px] max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]">
        {course.title}
      </h1>
      <p className="mt-[18px] max-w-[640px] text-[18px] leading-[1.6] text-lms-body">
        {course.description}
      </p>
      <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-3.5 text-[15px]">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-lms-muted">{label}</dt>
            <dd className="mt-[3px] font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Syllabus({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const length = useLength();
  return (
    <section aria-labelledby="whats-inside">
      <h2
        id="whats-inside"
        className="mt-[52px] text-[26px] leading-[1.2] font-bold tracking-[-0.4px]"
      >
        {t("inside")}
      </h2>
      <Accordion
        type="single"
        collapsible
        // Opens on the module to continue with.
        defaultValue={String((course.next?.moduleNumber ?? 1) - 1)}
        className="mt-[18px] border-t border-lms-rule"
      >
        {course.syllabus.map(({ title, steps }, i) => {
          const lessons = steps.filter((s) => s.kind === "lesson");
          return (
            <AccordionItem key={i} value={String(i)} className="border-b border-lms-rule">
              <AccordionTrigger className="min-h-[68px] items-center gap-3.5 rounded-md border-0 py-2 text-base tracking-normal **:data-[slot=accordion-trigger-icon]:-mx-1 **:data-[slot=accordion-trigger-icon]:size-[22px] **:data-[slot=accordion-trigger-icon]:text-lms-muted">
                <span className="flex-1 text-[18px] leading-[1.25] font-bold">{title}</span>
                <span className="text-[14px] leading-[normal] font-bold whitespace-nowrap text-lms-muted">
                  {t("lessons", { count: lessons.length })},{" "}
                  {length(lessons.reduce((sum, s) => sum + s.durationSeconds, 0))}
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-[18px] leading-[normal]">
                <ul>
                  {steps.map((step) => (
                    <Step key={step.id} code={course.code} step={step} />
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </section>
  );
}

function Step({
  code,
  step,
}: {
  code: string;
  step: OnlineCourse["syllabus"][number]["steps"][number];
}) {
  const t = useTranslations("Learn.course");
  const { state, title } = step;
  const href = stepHref(code, step);
  return (
    <li className="flex min-h-12 items-center gap-3.5 text-[16px]">
      <span className="flex-1">
        {state === "open" || state === "done" ? (
          <Link
            href={href}
            className="inline-flex min-h-11 items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring"
          >
            {title}
          </Link>
        ) : (
          title
        )}
      </span>
      {state === "free" ? (
        <Link href={href} className={RED_LINK}>
          {t("watchFree")}
          <span className="sr-only">: {title}</span>
        </Link>
      ) : state === "locked" ? (
        <LockIcon role="img" aria-label={t("locked")} className="size-4 text-lms-icon" />
      ) : state === "done" ? (
        <CheckIcon role="img" aria-label={t("done")} className="size-4 text-lms-green" />
      ) : null}
      <span className="min-w-[74px] shrink-0 text-right text-[14px] whitespace-nowrap text-lms-muted">
        {step.questions === null
          ? clock(step.durationSeconds)
          : t("questions", { count: step.questions })}
      </span>
    </li>
  );
}

export function Offer({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const tLibrary = useTranslations("Learn.library");
  const tHome = useTranslations("Learn.home");
  const date = useShortDate();
  const { access, locked, next, accessPeriod, priceCents, yourPriceCents, promotion } = course;
  const open = access.length > 0;
  const included = [
    t("allLessons", { lessons: course.lessons, quizzes: course.quizzes }),
    course.materials,
    course.certificate ? t("withCertificate") : null,
  ].filter((line) => line !== null);
  const [href, action] = next
    ? [stepHref(course.code, next), tLibrary(isStarted(course) ? "resume" : "start")]
    : !open && course.published && locked !== "revoked" && features.payments
      ? [`/learn/courses/${course.code}/checkout`, t(locked === "expired" ? "buyAgain" : "buy")]
      : [];

  return (
    <aside
      aria-label={t("offer")}
      className="flex-[1_1_382px] overflow-hidden rounded-[26px] border border-lms-line bg-white max-[701px]:basis-full"
    >
      <div
        className={cn(
          "flex items-end justify-between px-[30px] py-7 text-white",
          CATEGORY_BG[course.category],
        )}
      >
        <span className="text-[64px] leading-none font-bold tracking-[-2px]" lang="en">
          {course.category}
        </span>
        <span className="text-[15px] font-semibold">{t("videoCourse")}</span>
      </div>
      <div className="px-[30px] pt-7 pb-[30px]">
        {course.completedAt ? (
          <p className="mb-4 text-[16px] leading-[1.6] font-bold">
            {tHome("completedOn", { date: date(course.completedAt) })}
            {course.certificateStatus === "awaiting_approval" ? (
              <span className="block font-normal text-lms-body">{tHome("awaitingApproval")}</span>
            ) : null}
          </p>
        ) : null}
        {open ? (
          <>
            <p className="text-[26px] leading-[1.2] font-bold text-lms-green">
              {tLibrary(access.some((a) => a.source !== "pass") ? "yours" : "inPass")}
            </p>
            {access.map(({ source, expiresAt }) => (
              <p key={source} className="mt-2.5 text-[16px] leading-[1.6] text-lms-body">
                {expiresAt
                  ? tHome(`accessUntil.${source}`, { date: date(expiresAt) })
                  : tHome(`access.${source}`)}
              </p>
            ))}
            {course.published ? null : (
              <p className="mt-4 text-[15px] leading-normal font-bold">{t("noLongerSold")}</p>
            )}
          </>
        ) : (
          <>
            {locked ? (
              <p className="mb-4 text-[16px] leading-[1.6] font-bold">
                {tHome(`locked.${locked}`)}
              </p>
            ) : null}
            {locked === "revoked" || !course.published ? null : (
              <>
                <p className="text-[44px] leading-none font-bold tracking-[-1px]">
                  {price(yourPriceCents)}
                </p>
                {yourPriceCents < priceCents ? (
                  <p className="mt-2 text-[16px] text-lms-muted">
                    <s>{t("was", { price: price(priceCents) })}</s>
                  </p>
                ) : null}
                {/* Not when the member discount beat it. shortcut: worked out from the price, as in the
                    public catalog, so not named on a tie or with stacking; needs an API field. */}
                {promotion && promotion.priceCents === yourPriceCents ? (
                  <p className="mt-1 text-[15px] font-bold text-lms-red-deep">
                    {t("promotionUntil", { name: promotion.name, date: date(promotion.endsAt) })}
                  </p>
                ) : null}
                <p className="mt-2.5 text-[16px] leading-[1.6] text-lms-body">
                  {t(`period.${accessPeriod.unit}`, { count: accessPeriod.count })}
                </p>
              </>
            )}
          </>
        )}
        {href ? (
          <Button
            asChild
            className="mt-[22px] h-[54px] w-full border-0 bg-lms-red px-[26px] text-base font-bold shadow-none hover:bg-lms-red-deep"
          >
            <Link href={href}>{action}</Link>
          </Button>
        ) : null}
        {/* The certificate stays the student's when the access ends. */}
        {course.certificateStatus === "issued" ? (
          <Button
            asChild
            variant="outline"
            className="mt-3 h-[54px] w-full border-lms-control bg-white px-[26px] text-base font-bold hover:border-lms-control"
          >
            <Link href="/learn/certificates">{tHome("viewCertificate")}</Link>
          </Button>
        ) : null}
        <ul className="mt-6 flex flex-col gap-3 text-[15px] leading-[1.45]">
          {included.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {!open && course.published && locked !== "revoked" ? <PassNote course={course} /> : null}
      </div>
    </aside>
  );
}

/** How the learning pass relates to a course that this student cannot open. */
function PassNote({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const locale = useLocale();
  const { pass, passOffer, passEligible, passCategories } = course;
  const categories = listOf(passCategories, locale);
  const note = pass
    ? { title: t("notInYourPass"), text: t("notInYourPassText", { categories }) }
    : !passOffer
      ? null
      : passEligible
        ? {
            title: t("orPass"),
            text: t("orPassText", {
              price: price(passOffer.priceCents),
              count: passOffer.courseCount,
            }),
          }
        : { title: t("notInPass"), text: t("notInPassText", { categories }) };
  if (!note) return null;
  return (
    <div className="mt-6 border-t border-lms-line pt-5">
      <h2 className="text-[16px] font-bold tracking-normal">{note.title}</h2>
      <p className="mt-1.5 text-[14px] leading-normal text-lms-muted">{note.text}</p>
      <Link href="/learn/pass" className={RED_LINK}>
        {t("howPass")}
      </Link>
    </div>
  );
}

export function CourseSkeleton() {
  const t = useTranslations("Learn.course");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="flex animate-pulse flex-wrap items-start gap-x-14 gap-y-10"
    >
      <div className="min-w-0 flex-[999_1_640px] max-[701px]:basis-full">
        <div className="h-28 max-w-[720px] rounded-xl bg-lms-track" />
        <div className="mt-[18px] h-14 max-w-[600px] rounded-xl bg-lms-track" />
        <div className="mt-7 h-11 max-w-[660px] rounded-xl bg-lms-track" />
        <div className="mt-[52px] h-[340px] rounded-xl bg-lms-track" />
      </div>
      <div className="h-[600px] flex-[1_1_382px] rounded-[26px] border border-lms-line bg-white max-[701px]:basis-full" />
    </div>
  );
}
