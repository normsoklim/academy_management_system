"use client";

import { AwardIcon, CheckIcon, CirclePlayIcon, FileQuestionIcon, LockIcon } from "lucide-react";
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
import { FactStrip } from "@/features/catalog/components/FactStrip";
import { TrainerAvatar } from "@/features/trainers/components/TrainerAvatar";
import { getTrainer } from "@/features/trainers/data";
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

const CARD = "rounded-2xl border border-lms-line bg-white";
const H2 = "text-[26px] leading-[1.2] font-bold tracking-[-0.4px]";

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
            // On a phone the price comes before the modules, not after them.
            <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_372px] lg:grid-rows-[auto_1fr]">
              <Intro course={course} />
              <Offer course={course} />
              <div className="min-w-0 lg:col-start-1 lg:row-start-2">
                <Syllabus key={course.code} course={course} />
                <TrainerCard course={course} />
              </div>
            </div>
          )}
        </LearnPage>
      </div>
    </>
  );
}

function Intro({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const tCatalog = useTranslations("Catalog");
  const length = useLength();
  const { trainer } = course;
  const facts = [
    {
      label: t("modulesLabel"),
      value: t("modules", { count: course.syllabus.length }),
      note: t("lessons", { count: course.lessons }),
    },
    {
      label: t("length"),
      value: length(course.durationSeconds),
      note: tCatalog("video.ownPace"),
    },
    {
      label: t("level"),
      value: tCatalog(`levelName.${course.level}`),
      note: tCatalog(`category.${course.category}`),
    },
    {
      label: t("language"),
      value: t(`languages.${course.language}`),
      note: course.captions.map((c) => t("captions", { language: t(`languages.${c}`) })).join(", "),
    },
  ];
  return (
    <div className="min-w-0 lg:col-start-1 lg:row-start-1">
      <p className="text-[15px] font-bold text-lms-muted">
        {t("videoCourse")} · {tCatalog(`category.${course.category}`)}
      </p>
      <h1 className="mt-3 text-[44px] leading-[1.08] font-bold tracking-[-1px] max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]">
        {course.title}
      </h1>
      <p className="mt-4 max-w-[640px] text-[18px] leading-[1.6] text-lms-body">
        {course.description}
      </p>
      <p className="mt-6 flex items-center gap-3 text-[15px]">
        <TrainerAvatar
          name={trainer.name}
          category={course.category}
          className={cn("size-10 text-sm", CATEGORY_BG[course.category])}
        />
        <span>
          {t.rich("trainerLine", {
            name: trainer.name,
            strong: (chunks) => <strong>{chunks}</strong>,
          })}
        </span>
      </p>
      <FactStrip items={facts} className="mt-8 border-lms-line" />
    </div>
  );
}

function TrainerCard({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const tDetail = useTranslations("CourseDetail");
  // shortcut: the text about the trainer is static until GET /api/trainers/:id is ready (T2.1).
  const trainer = course.trainer.id ? getTrainer(course.trainer.id) : undefined;
  if (!trainer) return null;
  return (
    <section aria-labelledby="trainer-heading" className="mt-12">
      <h2 id="trainer-heading" className={H2}>
        {tDetail("trainer")}
      </h2>
      <div className={cn(CARD, "mt-[18px] p-5 min-[701px]:p-7")}>
        <div className="flex items-center gap-4">
          <TrainerAvatar
            name={trainer.name}
            category={course.category}
            className={cn("size-16 text-xl", CATEGORY_BG[course.category])}
          />
          <div className="min-w-0">
            <h3 className="text-[18px] leading-snug font-bold">{trainer.name}</h3>
            <p className="mt-0.5 text-[14px] leading-snug text-lms-muted">{trainer.headline}</p>
          </div>
        </div>
        <p className="mt-5 max-w-[640px] text-[16px] leading-[1.6] text-lms-body">{trainer.bio}</p>
        <Link href={`/trainers/${trainer.id}`} className={cn(LINK, "mt-3 font-bold")}>
          {t("trainerProfile")}
        </Link>
      </div>
    </section>
  );
}

function Syllabus({ course }: { course: OnlineCourse }) {
  const t = useTranslations("Learn.course");
  const length = useLength();
  return (
    <section aria-labelledby="whats-inside">
      <h2 id="whats-inside" className={H2}>
        {t("inside")}
      </h2>
      <div className={cn(CARD, "mt-[18px] px-5 min-[701px]:px-7")}>
        <Accordion
          type="single"
          collapsible
          // Opens on the module to continue with.
          defaultValue={String((course.next?.moduleNumber ?? 1) - 1)}
        >
          {course.syllabus.map(({ title, steps }, i) => {
            const lessons = steps.filter((s) => s.kind === "lesson");
            return (
              <AccordionItem key={i} value={String(i)} className="border-lms-line">
                <AccordionTrigger className="items-center gap-3.5 rounded-md border-0 py-5 text-base hover:no-underline tracking-normal **:data-[slot=accordion-trigger-icon]:-mx-1 **:data-[slot=accordion-trigger-icon]:size-[22px] **:data-[slot=accordion-trigger-icon]:text-lms-muted">
                  <span className="flex-1">
                    <span className="block text-[18px] leading-[1.3] font-bold">{title}</span>
                    <span className="mt-1 block text-[14px] leading-[normal] font-normal text-lms-muted">
                      {t("moduleNumber", { number: i + 1 })} ·{" "}
                      {t("lessons", { count: lessons.length })},{" "}
                      {length(lessons.reduce((sum, s) => sum + s.durationSeconds, 0))}
                    </span>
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
        {course.certificate ? (
          <div className="flex items-start gap-4 border-t border-lms-line py-6">
            <span
              aria-hidden="true"
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-xl text-white",
                CATEGORY_BG[course.category],
              )}
            >
              <AwardIcon className="size-6" strokeWidth={1.75} />
            </span>
            <div>
              <h3 className="text-[18px] leading-[1.3] font-bold">{t("certificateTitle")}</h3>
              <p className="mt-1 text-[14px] leading-[1.6] text-lms-muted">
                {t(course.finalQuiz ? "certificateFinal" : "certificateText")}
              </p>
            </div>
          </div>
        ) : null}
      </div>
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
  const Icon = step.kind === "quiz" ? FileQuestionIcon : CirclePlayIcon;
  return (
    <li className="flex min-h-12 items-center gap-3.5 text-[16px]">
      <Icon aria-hidden="true" className="size-[18px] shrink-0 text-lms-icon" strokeWidth={1.75} />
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
      <span className="min-w-[44px] shrink-0 text-right text-[14px] tabular-nums whitespace-nowrap text-lms-muted">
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
      className={cn(
        CARD,
        "self-start overflow-hidden shadow-[0_20px_44px_-12px_rgba(37,36,34,0.14)] lg:col-start-2 lg:row-span-2 lg:row-start-1",
        // On a low screen the card scrolls in itself, so its end can be reached.
        "lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto",
      )}
    >
      <div aria-hidden="true" className={cn("h-2", CATEGORY_BG[course.category])} />
      <div className="p-6 min-[701px]:p-7">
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
            <li key={line} className="flex gap-2.5">
              <CheckIcon
                aria-hidden="true"
                className="mt-0.5 size-[18px] shrink-0 text-lms-green"
                strokeWidth={2.5}
              />
              {line}
            </li>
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
      className="grid animate-pulse gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_372px]"
    >
      <div className="min-w-0">
        <div className="h-5 max-w-[260px] rounded-md bg-lms-track" />
        <div className="mt-3 h-24 max-w-[720px] rounded-xl bg-lms-track" />
        <div className="mt-4 h-14 max-w-[600px] rounded-xl bg-lms-track" />
        <div className="mt-6 h-10 max-w-[220px] rounded-xl bg-lms-track" />
        <div className="mt-8 h-[88px] rounded-2xl bg-lms-track" />
        <div className="mt-[92px] h-[340px] rounded-2xl bg-lms-track" />
      </div>
      <div className="h-[520px] rounded-2xl border border-lms-line bg-white" />
    </div>
  );
}
