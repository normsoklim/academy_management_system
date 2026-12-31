import {
  ArrowRightIcon,
  AwardIcon,
  CalendarDaysIcon,
  CheckIcon,
  LanguagesIcon,
  LaptopIcon,
  type LucideIcon,
  MailIcon,
  MapPinIcon,
  UsersIcon,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";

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
import { TrainerAvatar } from "../../trainers/components/TrainerAvatar";
import { getTrainer, type Trainer } from "../../trainers/data";
import type { Course } from "../data";
import { batchesOf, calendarLinks, getDetail, otherWebinars, relatedCourses } from "../detail";
import type { Detail } from "../detail-content";
import { CoursePrices } from "./CoursePrice";
import { CATEGORY_STYLE, StatusChip, useCourseText } from "./CourseParts";
import { CourseCard } from "./CourseViews";
import { FactStrip } from "./FactStrip";
import { BatchDates, BatchOptions, Deadline, type BatchText } from "./LiveBatches";
import { OpenCourses } from "./OpenCourses";
import { RegisterActions, RegisterBar, RegisterPrice } from "./RegisterActions";
import { SectionNav } from "./SectionNav";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";
const LINK = cn(
  "rounded-sm font-semibold underline underline-offset-4 hover:text-brand-deep",
  FOCUS,
);
/** Clears the header and the section links. */
const SECTION = "scroll-mt-36 pt-12";
/** Below lg the register bar covers the bottom of the screen: a focused control scrolls above it. */
const CLEAR_BAR = "max-lg:[&_:is(a,button,summary)]:scroll-mb-28";
const H2 = "text-2xl font-bold";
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

/** One course or live webinar (D61): what it is, what you learn, who teaches it, how to register. */
export function CourseDetailView({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail");
  const webinar = course.mode === "online_live";
  const trainer = course.trainerId ? getTrainer(course.trainerId) : undefined;
  const { objectives, skills, outline, agenda } = getDetail(course.code);
  const batches = batchesOf(course);
  const batchText = useBatchText();
  const texts = Object.fromEntries(batches.map((b) => [b.code, batchText(b)]));
  const parts = [
    { id: "about", label: t("nav.about") },
    outline && { id: "modules", label: t("nav.modules") },
    agenda && { id: "agenda", label: t("nav.agenda") },
    { id: "trainer", label: t(webinar ? "nav.speaker" : "nav.trainer") },
    batches.length > 1 && { id: "dates", label: t("nav.dates") },
    webinar ? { id: "before", label: t("nav.before") } : { id: "faq", label: t("nav.faq") },
  ].filter((part) => !!part);

  return (
    <CoursePrices path={`/courses/${course.code}`}>
      <div
        className={cn(
          "container-site -mt-19 grid lg:grid-cols-[minmax(0,1fr)_372px] lg:grid-rows-[auto_1fr] lg:gap-x-12",
          CLEAR_BAR,
        )}
      >
        <Hero course={course} trainer={trainer} />
        <RegisterCard course={course} batches={batches} texts={texts} />
        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <Facts course={course} modules={outline?.length} />
          <SectionNav label={t("nav.label")} items={parts} />
          <About course={course} objectives={objectives} skills={skills} />
          {outline && <Modules course={course} outline={outline} />}
          {agenda && <Agenda agenda={agenda} />}
          <TrainerSection course={course} trainer={trainer} />
          <BatchDates course={course} batches={batches} texts={texts} />
          {webinar ? <BeforeWebinar course={course} /> : <Faq course={course} />}
        </div>
      </div>
      <Related course={course} />
      <RegisterBar course={course} />
    </CoursePrices>
  );
}

function Hero({ course, trainer }: { course: Course; trainer?: Trainer }) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const style = CATEGORY_STYLE[course.category];
  const webinar = course.mode === "online_live";
  return (
    <section
      // The soft color of the department, over the full width of the screen.
      style={{ "--band": `var(--cat-${course.category.toLowerCase()}-soft)` } as CSSProperties}
      className="bg-(--band) pt-27 pb-20 [box-shadow:0_0_0_100vmax_var(--band)] [clip-path:inset(0_-100vmax)] lg:col-start-1 lg:row-start-1 lg:pb-22"
    >
      <Breadcrumbs
        items={[
          { label: tc("crumb"), href: "/courses" },
          webinar
            ? { label: t("webinars"), href: "/courses?format=online_live" }
            : {
                label: tc(`category.${course.category}`),
                href: `/courses?category=${course.category}`,
              },
          { label: course.code },
        ]}
      />
      <p className={cn("mt-8 flex items-center gap-2.5 text-sm font-bold", style.text)}>
        <span
          aria-hidden="true"
          className={cn("grid size-8 place-items-center rounded-lg text-white", style.cover)}
        >
          <style.Icon className="size-[18px]" strokeWidth={2} />
        </span>
        {webinar
          ? `${t("liveWebinar")} · ${tc(`category.${course.category}`)}`
          : tc(`category.${course.category}`)}
      </p>
      <h1 className="mt-4 text-title lg:text-[2.75rem] lg:leading-[1.08]">
        {stripLive(course.title)}
      </h1>
      <p className="mt-4 max-w-[62ch] text-lead text-pretty text-foreground/85">{course.summary}</p>
      {trainer && (
        <p className="mt-6 flex items-center gap-3 text-[15px]">
          <TrainerAvatar
            name={trainer.name}
            category={course.category}
            className="size-10 text-sm"
          />
          <span>
            {t.rich(webinar ? "speakerLine" : "trainerLine", {
              name: trainer.name,
              link: (chunks) => (
                <a href="#trainer" className={LINK}>
                  {chunks}
                </a>
              ),
            })}
          </span>
        </p>
      )}
    </section>
  );
}

function RegisterCard({
  course,
  batches,
  texts,
}: {
  course: Course;
  batches: Course[];
  texts: Record<string, BatchText>;
}) {
  const locale = useLocale();
  const t = useTranslations("CourseDetail");
  const text = texts[course.code]!;
  return (
    <aside
      id="register"
      aria-labelledby="register-heading"
      className={cn(
        "relative z-10 -mt-12 self-start rounded-2xl border border-border bg-card p-6 shadow-[0_20px_44px_-12px_rgba(37,36,34,0.16)] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-27",
        // On a low screen the card scrolls in itself, so its end can be reached.
        "lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto",
      )}
    >
      <h2 id="register-heading" className="sr-only">
        {t("registerHeading")}
      </h2>
      <RegisterPrice course={course} />
      {batches.length > 1 ? (
        <>
          <h3 className="mt-5 text-sm font-bold">{t("chooseBatch")}</h3>
          <BatchOptions batches={batches} current={course.code} texts={texts} />
        </>
      ) : (
        <ul className="mt-5 flex flex-col gap-3.5 border-t border-border pt-5 text-[15px]">
          <CardLine Icon={CalendarDaysIcon} note={text.time}>
            {text.date}
          </CardLine>
          <CardLine Icon={MapPinIcon}>{course.venue}</CardLine>
          <li>
            <StatusChip course={course} />
          </li>
        </ul>
      )}
      <RegisterActions course={course} loginHref={loginToEnrollHref(course.code, locale)} />
      <Deadline course={course} text={text.deadline} />
    </aside>
  );
}

function CardLine({
  Icon,
  note,
  children,
}: {
  Icon: LucideIcon;
  note?: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <Icon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0" strokeWidth={1.75} />
      <span>
        <span className="block font-bold">{children}</span>
        {note && <span className="mt-0.5 block text-sm text-muted-foreground">{note}</span>}
      </span>
    </li>
  );
}

function Facts({ course, modules }: { course: Course; modules?: number }) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const text = useCourseText();
  const webinar = course.mode === "online_live";
  const first =
    modules && !webinar
      ? {
          label: t("nav.modules"),
          value: t("modules", { count: modules }),
          note: (
            <a href="#modules" className={LINK}>
              {t("seeOutline")}
            </a>
          ),
        }
      : {
          label: t("fact.language"),
          value: tc(`language.${course.language}`),
          note: t("taughtIn"),
        };
  return (
    <FactStrip
      className="relative z-10 mt-8 border-border lg:-mt-10"
      items={[
        first,
        {
          label: tc("group.level"),
          value: tc(`levelName.${course.level}`),
          note:
            course.part && course.part > 1
              ? t("followsPart", { part: course.part, before: course.part - 1 })
              : t(`levelNote.${course.level}`),
        },
        { label: t("fact.duration"), value: course.durationLabel, note: text.time(course) },
        {
          label: tc("group.format"),
          value: tc(`format.${course.mode}`),
          note: course.venue,
        },
      ]}
    />
  );
}

function About({
  course,
  objectives,
  skills,
}: { course: Course } & Pick<Detail, "objectives" | "skills">) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const webinar = course.mode === "online_live";
  const details: { Icon: LucideIcon; title: string; text: string }[] = [
    {
      Icon: AwardIcon,
      title: course.certificate ? t("certificate") : t("noCertificate"),
      text: t(course.certificate ? "certShort" : "noCertShort"),
    },
    {
      Icon: LanguagesIcon,
      title: t("taughtInLanguage", { language: tc(`language.${course.language}`) }),
      text: t("liveTeaching"),
    },
    {
      Icon: UsersIcon,
      title: t("audience"),
      text: course.audience.map((a) => tc(`audience.${a}`)).join(", "),
    },
    webinar
      ? {
          Icon: MailIcon,
          title: t("linkTitle"),
          text: t("notes.link", { platform: course.venue }),
        }
      : { Icon: LaptopIcon, title: t("laptopTitle"), text: t("laptopText") },
  ];
  return (
    <div id="about" className="scroll-mt-36">
      {objectives && (
        <section className="pt-10" aria-labelledby="learn-heading">
          <h2 id="learn-heading" className={H2}>
            {t("learn")}
          </h2>
          <ul className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {objectives.map((o) => (
              <li key={o.title} className="flex gap-3">
                <CheckIcon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0 text-status-open"
                  strokeWidth={2.5}
                />
                <div>
                  <h3 className="text-base leading-snug font-bold tracking-normal">{o.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-foreground/80">{o.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {skills && (
        <section className={objectives ? "pt-12" : "pt-10"} aria-labelledby="skills-heading">
          <h2 id="skills-heading" className={H2}>
            {t(webinar ? "topics" : "skills")}
          </h2>
          <ul className="mt-5 flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li
                key={skill}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-semibold",
                  CATEGORY_STYLE[course.category].soft,
                  CATEGORY_STYLE[course.category].text,
                )}
              >
                {skill}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="pt-12" aria-labelledby="details-heading">
        <h2 id="details-heading" className={H2}>
          {t("details")}
        </h2>
        <ul className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {details.map(({ Icon, title, text }) => (
            <li key={title} className="flex gap-3.5">
              <Icon aria-hidden="true" className="mt-0.5 size-6 shrink-0" strokeWidth={1.75} />
              <div>
                <h3 className="text-base leading-snug font-bold tracking-normal">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Modules({ course, outline }: { course: Course; outline: NonNullable<Detail["outline"]> }) {
  const t = useTranslations("CourseDetail");
  return (
    <section id="modules" className={SECTION} aria-labelledby="modules-heading">
      <h2 id="modules-heading" className={H2}>
        {t("modulesTitle", { count: outline.length })}
      </h2>
      <div className="mt-5 rounded-2xl border border-border bg-card px-5 sm:px-7">
        <Accordion type="multiple" defaultValue={["0"]}>
          {outline.map((m, i) => (
            <AccordionItem key={m.title} value={String(i)} className="border-border">
              <AccordionTrigger className="items-center gap-4 py-5 hover:no-underline **:data-[slot=accordion-trigger-icon]:size-5">
                <span>
                  <span className="block text-lg leading-snug font-bold">{m.title}</span>
                  <span className="mt-1 block text-[13px] font-normal text-muted-foreground">
                    {t("moduleLine", { number: i + 1, count: m.topics.length })}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="pb-6 text-[15px] leading-relaxed">
                <p className="max-w-[62ch] text-foreground/80">{m.text}</p>
                <ul className="mt-1 flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
                  {m.topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        {course.certificate && (
          <div className="flex items-start gap-4 border-t border-border py-6">
            <span
              aria-hidden="true"
              className={cn(
                "grid size-12 shrink-0 place-items-center rounded-xl",
                CATEGORY_STYLE[course.category].soft,
                CATEGORY_STYLE[course.category].text,
              )}
            >
              <AwardIcon className="size-6" strokeWidth={1.75} />
            </span>
            <div>
              <h3 className="text-lg font-bold tracking-normal">{t("certTitle")}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("certText")}</p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Agenda({ agenda }: { agenda: NonNullable<Detail["agenda"]> }) {
  const t = useTranslations("CourseDetail");
  return (
    <section id="agenda" className={SECTION} aria-labelledby="agenda-heading">
      <h2 id="agenda-heading" className={H2}>
        {t("agenda")}
      </h2>
      <ol className="mt-5 divide-y divide-border rounded-2xl border border-border bg-card px-5 sm:px-7">
        {agenda.map((a) => (
          <li key={a.time} className="flex gap-5 py-5 sm:gap-8">
            <span className="w-12 shrink-0 leading-snug font-bold tabular-nums">{a.time}</span>
            <div>
              <h3 className="text-base leading-snug font-bold tracking-normal">{a.title}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-foreground/80">{a.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TrainerSection({ course, trainer }: { course: Course; trainer?: Trainer }) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const webinar = course.mode === "online_live";
  return (
    <section id="trainer" className={SECTION} aria-labelledby="trainer-heading">
      <h2 id="trainer-heading" className={H2}>
        {t(webinar ? "speaker" : "trainer")}
      </h2>
      <div className="mt-5 rounded-2xl border border-border bg-card p-5 sm:p-7">
        {trainer ? (
          <>
            <div className="flex items-center gap-4">
              <TrainerAvatar
                name={trainer.name}
                category={course.category}
                className="size-16 text-xl"
              />
              <div className="min-w-0">
                <h3 className="text-lg font-bold tracking-normal">{trainer.name}</h3>
                <p className="mt-0.5 text-sm leading-snug text-muted-foreground">
                  {trainer.headline}
                </p>
              </div>
            </div>
            <p className="mt-5 max-w-[65ch] text-[15px] leading-relaxed text-foreground/80">
              {trainer.bio}
            </p>
            <ul className="mt-4 flex flex-col gap-2 text-[15px]">
              {trainer.credentials.map((line) => (
                <li key={line} className="flex gap-2.5">
                  <CheckIcon
                    aria-hidden="true"
                    className="mt-0.5 size-[18px] shrink-0 text-muted-foreground"
                  />
                  {line}
                </li>
              ))}
            </ul>
            <Link
              href={`/trainers/${trainer.id}`}
              className={cn(LINK, "mt-4 inline-flex min-h-11 items-center text-[15px]")}
            >
              {t("viewProfile")}
            </Link>
          </>
        ) : (
          <>
            <h3 className="text-lg font-bold tracking-normal">{tc("trainerTbc")}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
              {t("trainerSoon")}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function BeforeWebinar({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail");
  return (
    <section id="before" className={SECTION} aria-labelledby="before-heading">
      <h2 id="before-heading" className={H2}>
        {t("before")}
      </h2>
      <ul className="mt-5 flex flex-col gap-3">
        {(["install", "early", "question"] as const).map((k) => (
          <li key={k} className="flex gap-3 text-[15px] leading-relaxed">
            <CheckIcon
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-status-open"
              strokeWidth={2.5}
            />
            {t(`beforeItems.${k}`, { platform: course.venue })}
          </li>
        ))}
      </ul>
      <CalendarButtons course={course} />
    </section>
  );
}

function CalendarButtons({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail.calendar");
  const links = calendarLinks(course);
  const pill = cn(
    "inline-flex h-11 items-center rounded-full border border-foreground/20 bg-card px-4 text-sm font-semibold hover:bg-secondary",
    FOCUS,
  );
  return (
    <ul className="mt-6 flex flex-wrap gap-2" aria-label={t("label")}>
      {(["google", "outlook"] as const).map((k) => (
        <li key={k}>
          <a href={links[k]} target="_blank" rel="noopener noreferrer" className={pill}>
            {t(k)}
            <span className="sr-only"> {t("newTab")}</span>
          </a>
        </li>
      ))}
      <li>
        <a href={links.ics} download={`${course.code}.ics`} className={pill}>
          {t("ics")}
        </a>
      </li>
    </ul>
  );
}

function Faq({ course }: { course: Course }) {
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
    <section id="faq" className={SECTION} aria-labelledby="faq-heading">
      <h2 id="faq-heading" className={H2}>
        {t("title")}
      </h2>
      <Accordion type="single" collapsible className="mt-3 border-b border-border">
        {items.map(([key, q, a]) => (
          <AccordionItem key={key} value={key!} className="border-border">
            <AccordionTrigger className="items-center gap-4 py-5 text-base font-bold hover:no-underline **:data-[slot=accordion-trigger-icon]:size-5">
              {q}
            </AccordionTrigger>
            <AccordionContent className="max-w-[65ch] pb-5 text-[15px] leading-relaxed text-foreground/80">
              {a}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}

function Related({ course }: { course: Course }) {
  const t = useTranslations("CourseDetail");
  const webinar = course.mode === "online_live";
  const list = webinar ? otherWebinars(course) : relatedCourses(course);
  if (!list.length) return null;
  const all = webinar ? "/courses?format=online_live" : "/courses";
  return (
    <CoursePrices path="/courses" allPages>
      <OpenCourses
        className={cn("container-site pt-20 pb-20", CLEAR_BAR)}
        labelledBy="related-heading"
        header={
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="related-heading" className="text-[28px] font-bold">
              {t(webinar ? "moreWebinars" : "related")}
            </h2>
            <Link
              href={all}
              className={cn(LINK, "inline-flex min-h-11 items-center gap-2 text-[15px]")}
            >
              {t("seeAll")}
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </div>
        }
        items={list.map((c) => ({
          course: { code: c.code, status: c.status },
          card: <CourseCard course={c} />,
        }))}
      />
    </CoursePrices>
  );
}
