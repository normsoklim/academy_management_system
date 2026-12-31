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
import { type CourseContent, noContent } from "../content";
import type { Course } from "../data";
import { batchesOf, calendarLinks, getDetail, otherWebinars, relatedCourses } from "../detail";
import { FOCUS, H2, LINK, SECTION } from "./CourseContentSections";
import { CoursePrices } from "./CoursePrice";
import { CATEGORY_STYLE, StatusChip, useCourseText } from "./CourseParts";
import { CourseCard } from "./CourseViews";
import { FactStrip } from "./FactStrip";
import { BatchDates, BatchOptions, Deadline, type BatchText } from "./LiveBatches";
import { OpenCourses } from "./OpenCourses";
import {
  LiveAgenda,
  LiveFacts,
  LiveModules,
  LiveObjectives,
  LiveSectionNav,
  LiveSkills,
} from "./LiveContent";
import { RegisterActions, RegisterBar, RegisterPrice } from "./RegisterActions";

/** Below lg the register bar covers the bottom of the screen: a focused control scrolls above it. */
const CLEAR_BAR = "max-lg:[&_:is(a,button,summary)]:scroll-mb-28";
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
  const { objectives, skills, outline, agenda } = { ...noContent, ...getDetail(course.code) };
  const batches = batchesOf(course);
  const batchText = useBatchText();
  const texts = Object.fromEntries(batches.map((b) => [b.code, batchText(b)]));
  const parts = [
    { id: "about", label: t("nav.about") },
    webinar
      ? { id: "agenda", label: t("nav.agenda"), list: "agenda" as const, built: agenda.length }
      : { id: "modules", label: t("nav.modules"), list: "outline" as const, built: outline.length },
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
          <Facts course={course} modules={outline.length} />
          <LiveSectionNav code={course.code} label={t("nav.label")} items={parts} />
          <About course={course} objectives={objectives} skills={skills} />
          {webinar ? (
            <LiveAgenda code={course.code} agenda={agenda} />
          ) : (
            <LiveModules
              code={course.code}
              outline={outline}
              certificate={course.certificate}
              category={course.category}
            />
          )}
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

function Facts({ course, modules }: { course: Course; modules: number }) {
  const tc = useTranslations("Catalog");
  const t = useTranslations("CourseDetail");
  const text = useCourseText();
  const strip = {
    className: "relative z-10 mt-8 border-border lg:-mt-10",
    items: [
      {
        label: t("fact.language"),
        value: tc(`language.${course.language}`),
        note: t("taughtIn"),
      },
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
    ],
  };
  return course.mode === "online_live" ? (
    <FactStrip {...strip} />
  ) : (
    <LiveFacts code={course.code} modules={modules} {...strip} />
  );
}

function About({
  course,
  objectives,
  skills,
}: { course: Course } & Pick<CourseContent, "objectives" | "skills">) {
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
      <LiveObjectives code={course.code} items={objectives} />
      <LiveSkills code={course.code} skills={skills} category={course.category} webinar={webinar} />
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
