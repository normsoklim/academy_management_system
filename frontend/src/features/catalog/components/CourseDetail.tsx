import { ArrowUpRightIcon, CheckIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { loginToEnrollHref } from "../../enrollment/offering";
import { EventDateBlock } from "../../events/components/EventDateBlock";
import { TrainerPhoto } from "../../trainers/components/TrainerPhoto";
import { getTrainer } from "../../trainers/data";
import type { Course } from "../data";
import { batchesOf, calendarLinks, getDetail, otherWebinars } from "../detail";
import { CoursePrice, CoursePrices, PromoBadge } from "./CoursePrice";
import { CATEGORY_STYLE, useCourseText } from "./CourseParts";
import { BatchOptions, BatchTable, Deadline, type BatchText } from "./LiveBatches";
import { PriceDetails } from "./PriceDetails";
import { RegisterActions } from "./RegisterActions";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";
const CARD = "rounded-[20px] border border-border bg-card p-6 md:p-7";
const stripLive = (title: string) => title.replace(/^Live webinar: /, "");

function useBatchText() {
  const format = useFormatter();
  const text = useCourseText();
  return (c: Course): BatchText => ({
    date: text.date(c),
    time: text.time(c),
    deadline: format.dateTime(new Date(c.deadline), {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
  });
}

function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("eyebrow text-brand-deep", className)}>{children}</p>;
}

function Facts({ items, dark }: { items: [string, ReactNode][]; dark?: boolean }) {
  return (
    <dl
      className={cn(
        "mt-7 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))]",
        dark ? "gap-6" : "gap-3",
      )}
    >
      {items.map(([label, value]) => (
        <div
          key={label}
          className={dark ? undefined : "rounded-[14px] border border-border bg-card px-4 py-3.5"}
        >
          <dt
            className={cn(
              "text-[11px] font-bold tracking-[0.1em] uppercase",
              dark ? "text-white/70" : "text-muted-foreground",
            )}
          >
            {label}
          </dt>
          <dd className="mt-1.5 text-[15px] leading-snug font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TrainerCard({ course, speaker }: { course: Course; speaker?: boolean }) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const trainer = course.trainerId ? getTrainer(course.trainerId) : undefined;
  const name = trainer?.name ?? tc("trainerTbc");
  return (
    <section className={CARD} aria-labelledby="trainer-heading">
      <Eyebrow>{speaker ? t("speaker") : t("trainer")}</Eyebrow>
      <div className="mt-4 flex items-start gap-5">
        <TrainerPhoto name={name} className="w-24 shrink-0 p-2 text-[10px]" />
        <div className="min-w-0">
          <h3 id="trainer-heading" className="text-xl font-bold">
            {name}
          </h3>
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {trainer?.id ?? tc("trainerTbcId")}
          </p>
          {trainer && (
            <>
              <p className="mt-2 text-sm text-brand-deep">{trainer.role}</p>
              {!speaker && <p className="mt-2 text-sm leading-relaxed">{trainer.expertise}</p>}
              <Link
                href={`/trainers/${trainer.id}`}
                className={cn(
                  "mt-3 inline-flex items-center gap-2 text-[13px] font-bold hover:text-brand-deep",
                  FOCUS,
                )}
              >
                {t("viewProfile")}
                <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function Audience({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  return (
    <>
      <Eyebrow>{t("audience")}</Eyebrow>
      <ul className="mt-4 flex flex-wrap gap-2 text-[13px] font-semibold">
        {course.audience.map((a) => (
          <li key={a} className="rounded-full bg-cream px-3 py-1.5">
            {tc(`audience.${a}`)}
          </li>
        ))}
      </ul>
    </>
  );
}

export function CourseDetailView({ course }: { course: Course }) {
  const locale = useLocale();
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const text = useCourseText();
  const style = CATEGORY_STYLE[course.category];
  const batches = batchesOf(course);
  const batchText = useBatchText();
  const texts = Object.fromEntries(batches.map((b) => [b.code, batchText(b)]));
  const deadline = batchText(course).deadline;
  const { objectives } = getDetail(course.code);
  const chip = "rounded-full border border-border bg-card px-3 py-1.5";

  return (
    <CoursePrices path={`/courses/${course.code}`}>
      <section className="-mt-19 bg-cream pt-19">
        <div className="container-site pt-8 pb-14">
          <Breadcrumbs
            items={[
              { label: tc("crumb"), href: "/courses" },
              {
                label: tc(`category.${course.category}`),
                href: `/courses?category=${course.category}`,
              },
              { label: course.code },
            ]}
          />
          <div className="mt-6 flex flex-wrap items-start gap-10">
            <div className="min-w-0 grow-[999] basis-[320px] lg:basis-[600px]">
              <ul className="flex flex-wrap gap-2 text-xs font-bold">
                <li className={cn("rounded-full px-3 py-1.5 text-white", style.cover)}>
                  {course.category} · {tc(`category.${course.category}`)}
                </li>
                <li className={chip}>{text.level(course)}</li>
                <li className={chip}>{tc(`format.${course.mode}`)}</li>
                {course.certificate && <li className={chip}>{t("certificate")}</li>}
              </ul>
              <h1 className="mt-5 text-title">{course.title}</h1>
              <p className="mt-3.5 text-sm text-muted-foreground">
                {t.rich("codeLine", {
                  code: course.code,
                  strong: (chunks) => (
                    <strong className={cn("font-mono text-[15px]", style.text)}>{chunks}</strong>
                  ),
                })}
              </p>
              <p className="mt-4 max-w-[680px] text-[17px] leading-[1.75] text-foreground/80">
                {course.summary}
              </p>
              <Facts
                items={[
                  [t("fact.dates"), text.date(course)],
                  [t("fact.time"), text.time(course)],
                  [t("fact.duration"), course.durationLabel],
                  [t("fact.venue"), course.venue],
                  [t("fact.language"), tc(`language.${course.language}`)],
                  [t("fact.deadline"), <Deadline key="deadline" course={course} text={deadline} />],
                ]}
              />
            </div>
            <aside
              id="register"
              aria-labelledby="register-heading"
              className="w-full grow basis-[320px] rounded-[22px] bg-card p-6 shadow-[0_22px_50px_rgba(37,36,34,0.10)] lg:max-w-[400px]"
            >
              <h2 id="register-heading" className="text-xl font-bold">
                {batches.length > 1 ? t("chooseBatch") : t("thisCourse")}
              </h2>
              <BatchOptions batches={batches} current={course.code} texts={texts} />
              <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4">
                <span className="text-sm text-muted-foreground">{t("fee")}</span>
                <span className="text-right">
                  <CoursePrice course={course} className="text-[28px] font-bold" badged />
                </span>
              </div>
              <PromoBadge code={course.code} className="mt-2" />
              <PriceDetails course={course} />
              <p className="mt-1 text-xs text-muted-foreground">
                <Deadline course={course} text={deadline} sentence />
              </p>
              <RegisterActions
                code={course.code}
                status={course.status}
                loginHref={loginToEnrollHref(course.code, locale)}
              />
            </aside>
          </div>
        </div>
      </section>

      {objectives && (
        <section
          className="container-site flex flex-wrap gap-10 pt-16 md:pt-20"
          aria-labelledby="learn-heading"
        >
          <div className="min-w-0 grow-[999] basis-[320px] lg:basis-[600px]">
            <Eyebrow>{t("learn")}</Eyebrow>
            <h2 id="learn-heading" className="mt-2.5 text-3xl font-bold md:text-[38px]">
              {t("learnTitle")}
            </h2>
            <ol className="mt-6 grid gap-3.5 md:grid-cols-2">
              {objectives.map((o, i) => (
                <li
                  key={o.title}
                  className="flex gap-4 rounded-2xl border border-border bg-card p-5"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-[10px] font-bold",
                      style.soft,
                      style.text,
                    )}
                  >
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-[17px] font-semibold">{o.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">{o.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <CoursePoster course={course} />
        </section>
      )}

      <div className="container-site grid gap-6 pt-16 md:grid-cols-2">
        <TrainerCard course={course} />
        {course.certificate && (
          <section
            className="rounded-[20px] bg-charcoal p-6 text-white md:p-7"
            aria-labelledby="cert-heading"
          >
            <Eyebrow className="text-[#ff8a8e]">{t("fact.certificate")}</Eyebrow>
            <h3 id="cert-heading" className="mt-3 text-xl font-bold">
              {t("certTitle")}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-white/80">{t("certText")}</p>
          </section>
        )}
      </div>

      <BatchTable course={course} batches={batches} texts={texts} />

      <div className="container-site flex flex-wrap gap-10 pt-16 pb-20">
        <section className="grow basis-[300px]">
          <Audience course={course} />
        </section>
        <CourseFaq course={course} />
      </div>
    </CoursePrices>
  );
}

export function WebinarDetailView({ course }: { course: Course }) {
  const locale = useLocale();
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const text = useCourseText();
  const format = useFormatter();
  const { agenda } = getDetail(course.code);
  const more = otherWebinars(course);
  const platform = course.venue;
  const deadline = useBatchText()(course).deadline;

  return (
    <CoursePrices path={`/courses/${course.code}`}>
      <div className="container-site pt-8">
        <Breadcrumbs
          items={[
            { label: tc("crumb"), href: "/courses" },
            { label: t("webinars"), href: "/courses?format=online_live" },
            { label: course.code },
          ]}
        />
      </div>
      <section className="mt-6 px-3 md:px-6">
        <div className="mx-auto max-w-[90rem] rounded-2xl bg-charcoal text-white">
          <div className="container-site flex flex-wrap items-start gap-10 py-10 md:py-14">
            <div className="flex min-w-0 grow-[999] basis-[320px] flex-wrap gap-8 lg:basis-[600px]">
              <EventDateBlock
                startsAt={course.startsAt}
                className="self-start border border-white/20 bg-transparent"
              />
              <div className="min-w-0 grow basis-[280px]">
                <ul className="flex flex-wrap gap-2 text-xs font-bold">
                  <li className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1.5 uppercase">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />
                    {t("liveWebinar")}
                  </li>
                  <li
                    className={cn(
                      "rounded-full px-3 py-1.5",
                      CATEGORY_STYLE[course.category].cover,
                    )}
                  >
                    {course.category} · {tc(`category.${course.category}`)}
                  </li>
                  <li className="rounded-full border border-white/30 px-3 py-1.5">
                    {text.level(course)}
                  </li>
                </ul>
                <h1 className="mt-5 text-title text-white">{stripLive(course.title)}</h1>
                <p className="mt-3 text-sm text-white/75">
                  {t.rich("codeLine", {
                    code: course.code,
                    strong: (chunks) => <strong className="font-mono text-white">{chunks}</strong>,
                  })}
                </p>
                <p className="mt-4 max-w-[640px] text-[17px] leading-[1.75] text-white/90">
                  {course.summary}
                </p>
                <Facts
                  dark
                  items={[
                    [t("fact.time"), text.time(course)],
                    [t("fact.platform"), platform],
                    [t("fact.language"), tc(`language.${course.language}`)],
                    [
                      t("fact.certificate"),
                      course.certificate ? t("certificate") : t("noCertificate"),
                    ],
                  ]}
                />
                <CalendarButtons course={course} />
              </div>
            </div>
            <aside
              aria-labelledby="register-heading"
              className="w-full grow basis-[300px] rounded-[22px] bg-card p-6 text-foreground lg:max-w-[380px]"
            >
              <div className="flex items-baseline justify-between">
                <h2 id="register-heading" className="text-xl font-bold">
                  {t("registerHeading")}
                </h2>
                <span className="shrink-0 text-right">
                  <CoursePrice course={course} className="text-[26px] font-bold" badged />
                </span>
              </div>
              <PromoBadge code={course.code} className="mt-2" />
              <PriceDetails course={course} />
              <p className="mt-2 text-[13px] text-muted-foreground">
                <Deadline course={course} text={deadline} sentence />
              </p>
              <RegisterActions
                code={course.code}
                status={course.status}
                loginHref={loginToEnrollHref(course.code, locale)}
              />
              <ul className="mt-5 flex flex-col gap-2 border-t border-border pt-4 text-[13px] text-foreground/80">
                <li>{t("notes.link", { platform })}</li>
                <li>{t("notes.reference")}</li>
              </ul>
            </aside>
          </div>
        </div>
      </section>

      <div className="container-site flex flex-wrap gap-12 pt-16">
        {agenda && (
          <section
            className="min-w-0 grow-[999] basis-[320px] lg:basis-[560px]"
            aria-labelledby="agenda-heading"
          >
            <Eyebrow>{t("agenda")}</Eyebrow>
            <h2 id="agenda-heading" className="mt-2.5 mb-4 text-3xl font-bold md:text-4xl">
              {t("agendaTitle")}
            </h2>
            <ol>
              {agenda.map((a) => (
                <li key={a.time} className="flex gap-5 border-t border-border py-4">
                  <span className="w-16 shrink-0 font-mono text-[13px] font-bold">{a.time}</span>
                  <span>
                    <strong className="block text-base font-semibold">{a.title}</strong>
                    <span className="mt-1 block text-sm leading-relaxed text-foreground/80">
                      {a.text}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
        <div className="flex min-w-0 grow basis-[300px] flex-col gap-5 lg:max-w-[420px]">
          <TrainerCard course={course} speaker />
          <div className={CARD}>
            <Audience course={course} />
          </div>
          <section className={CARD} aria-labelledby="before-heading">
            <h2 id="before-heading" className="eyebrow text-brand-deep">
              {t("before")}
            </h2>
            <ul className="mt-3.5 flex flex-col gap-2.5">
              {(["install", "early", "question"] as const).map((k) => (
                <li key={k} className="flex gap-3 text-[15px] leading-relaxed">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-status-open-soft text-status-open">
                    <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3.5} />
                  </span>
                  {t(`beforeItems.${k}`, { platform })}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {more.length > 0 && (
        <section className="container-site pt-16 pb-20" aria-labelledby="more-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="more-heading" className="text-3xl font-bold md:text-[34px]">
              {t("moreWebinars")}
            </h2>
            <Link
              href="/courses?format=online_live"
              className={cn(
                "inline-flex items-center gap-2 text-sm font-bold hover:text-brand-deep",
                FOCUS,
              )}
            >
              {t("seeAll")}
              <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          <ul className="mt-5 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {more.map((w) => (
              <li key={w.code}>
                <Link
                  href={`/courses/${w.code}`}
                  className={cn(
                    "flex items-center gap-4 rounded-2xl border border-border bg-card p-4 hover:bg-secondary",
                    FOCUS,
                  )}
                >
                  <span className="w-16 shrink-0 border-r-2 border-border pr-3.5">
                    <span className="block text-[28px] leading-none font-bold">
                      {format.dateTime(new Date(w.startsAt), { day: "numeric" })}
                    </span>
                    <span className="mt-1 block text-[11px] font-bold tracking-wide uppercase">
                      {format.dateTime(new Date(w.startsAt), { month: "short", year: "numeric" })}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block font-mono text-[11px] font-bold text-muted-foreground">
                      {w.code}
                    </span>
                    <span className="mt-0.5 block text-[15px] font-semibold">
                      {stripLive(w.title)}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {text.time(w)} · {tc(`language.${w.language}`)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </CoursePrices>
  );
}

// Decorative stand-in until courses have poster images.
function CoursePoster({ course }: { course: Course }) {
  const style = CATEGORY_STYLE[course.category];
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative hidden aspect-[4/5] grow basis-[300px] overflow-hidden rounded-[18px] p-6 text-white md:flex md:flex-col md:justify-between lg:max-w-[400px]",
        style.cover,
      )}
    >
      <span className="w-fit rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold text-foreground">
        {course.code}
      </span>
      <p className="relative text-2xl leading-tight font-bold">{course.title}</p>
      <style.Icon
        strokeWidth={1.5}
        className="absolute -right-6 -bottom-6 size-56 opacity-[0.16]"
      />
    </div>
  );
}

function CourseFaq({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail.faq");
  const items = [
    ["laptop", t("laptop.q"), t("laptop.a")],
    ["transfer", t("transfer.q"), t("transfer.a")],
    [
      "certificate",
      t("certificate.q"),
      course.certificate ? t("certificate.yes") : t("certificate.no"),
    ],
  ];
  return (
    <section
      className="min-w-0 grow-[999] basis-[320px] lg:basis-[560px]"
      aria-labelledby="faq-heading"
    >
      <h2 id="faq-heading" className="eyebrow text-brand-deep">
        {t("title")}
      </h2>
      <Accordion type="single" collapsible className="mt-3 border-b border-border">
        {items.map(([key, q, a]) => (
          <AccordionItem key={key} value={key} className="border-border">
            <AccordionTrigger className="py-5 text-base font-semibold hover:no-underline">
              {q}
            </AccordionTrigger>
            <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
              {a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

function CalendarButtons({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail.calendar");
  const links = calendarLinks(course);
  const pill = cn(
    "rounded-full border border-white/30 px-4 py-2 text-[13px] font-semibold text-white hover:bg-white/10",
    FOCUS,
    "focus-visible:ring-offset-charcoal",
  );
  return (
    <ul className="mt-6 flex flex-wrap gap-2" aria-label={t("label")}>
      <li>
        <a href={links.google} target="_blank" rel="noopener noreferrer" className={pill}>
          {t("google")}
          <span className="sr-only"> {t("newTab")}</span>
        </a>
      </li>
      <li>
        <a href={links.outlook} target="_blank" rel="noopener noreferrer" className={pill}>
          {t("outlook")}
          <span className="sr-only"> {t("newTab")}</span>
        </a>
      </li>
      <li>
        <a href={links.ics} download={`${course.code}.ics`} className={pill}>
          {t("ics")}
        </a>
      </li>
    </ul>
  );
}
