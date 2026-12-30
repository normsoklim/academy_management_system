"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import {
  getMyLearning,
  type LearningCourse,
  type LearningPass,
  type LearningStep,
  type MyLearning as Learning,
} from "../api";
import { courseEndsInDays, endsInDays, passEnd } from "../expiry";
import { clock, useShortDate } from "../format";
import { countSteps, isStarted, stepHref } from "../steps";
import { Chip } from "./Chip";
import { LearnPage } from "./LearnPage";
import { CATEGORY_BG, StepTrack } from "./StepTrack";

const CARD = "rounded-[20px] border border-lms-line bg-white";
const FILTERS = ["all", "in-progress", "completed"] as const;

// LMS design screen 1 (P3.2-08): the student's online courses, with the last one opened on top.
export function MyLearning() {
  const t = useTranslations("Learn.home");
  return (
    <LearnPage title={t("titleDone")} load={getMyLearning} skeleton={<MyLearningSkeleton />}>
      {(data) => <Content {...data} />}
    </LearnPage>
  );
}

function Content({ courses, pass }: Learning) {
  const t = useTranslations("Learn.home");
  const current = courses.find((c) => c.next);
  if (courses.length === 0)
    return (
      <>
        <Title>{t("titleDone")}</Title>
        <div className={cn(CARD, "mt-6 max-w-[640px] p-6 sm:p-8")}>
          <h2 className="text-xl font-bold">{t(pass ? "emptyPassTitle" : "emptyTitle")}</h2>
          <p className="mt-2 text-[15px] leading-normal text-lms-muted">
            {t(pass ? "emptyPassText" : "emptyText")}
          </p>
          <RedLink href="/learn/library" className="mt-5">
            {t("browse")}
          </RedLink>
        </div>
      </>
    );
  return (
    <>
      <Title>{t(current ? "title" : "titleDone")}</Title>
      {current?.next ? <Continue course={current} next={current.next} /> : null}
      <div className="mt-12 flex flex-wrap items-start gap-8">
        <Courses courses={courses} pass={pass} />
        <aside className="flex flex-[1_1_340px] flex-col gap-5">
          {current ? <CertificateGoal course={current} /> : null}
          <Access courses={courses} pass={pass} />
        </aside>
      </div>
    </>
  );
}

const Title = ({ children }: { children: string }) => (
  <h1 className="text-[40px] leading-[1.1] font-bold tracking-[-1px]">{children}</h1>
);

function RedLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: string;
}) {
  return (
    <Button
      asChild
      className={cn(
        "h-[50px] border-0 bg-lms-red px-7 text-base font-bold shadow-none hover:bg-lms-red-deep",
        className,
      )}
    >
      <Link href={href}>{children}</Link>
    </Button>
  );
}

function Continue({ course, next }: { course: LearningCourse; next: LearningStep }) {
  const t = useTranslations("Learn.home");
  const started = next.positionSeconds > 0;
  const position = clock(next.positionSeconds);
  const where = { module: next.moduleNumber, step: next.stepNumber };
  const action = t(next.kind === "quiz" ? "openQuiz" : started ? "resumeLesson" : "startLesson");

  return (
    <section
      aria-label={t("continue")}
      className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-5 rounded-[28px] bg-lms-dark p-5 text-white"
    >
      {/* The same link as the button below, so the keyboard and screen readers meet it once. */}
      <Link
        href={stepHref(course.code, next)}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-video min-w-0 flex-[1_1_480px] overflow-hidden rounded-[16px] bg-lms-tint"
      >
        {next.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- the video host makes the size
          <img src={next.thumbnailUrl} alt="" className="size-full object-cover" />
        ) : null}
        <span className="absolute top-1/2 left-1/2 flex size-14 -translate-1/2 items-center justify-center rounded-full bg-lms-red md:size-[76px]">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="#fff">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
        {started ? (
          <span
            className="absolute bottom-0 left-0 h-1.5 bg-lms-red"
            style={{ width: `${(next.positionSeconds / next.durationSeconds) * 100}%` }}
          />
        ) : null}
      </Link>
      <div className="min-w-0 flex-[1_1_420px] py-3 pr-5">
        <p className="text-[15px] text-lms-dark-muted">{course.title}</p>
        <h2 className="mt-2 text-[34px] leading-[1.15] font-bold tracking-[-0.7px]">
          {next.title}
        </h2>
        <p className="mt-2.5 text-base leading-[1.6] text-lms-dark-muted">
          {next.kind === "quiz"
            ? t("whereQuiz", where)
            : started
              ? t("whereStopped", { ...where, position, duration: clock(next.durationSeconds) })
              : t("whereNew", { ...where, duration: clock(next.durationSeconds) })}
        </p>
        <StepTrack
          modules={course.modules}
          label={t("steps", countSteps(course.modules))}
          done="bg-white"
          empty="bg-[#4A4641]"
          now="bg-[#FF6B70]"
          className="mt-[26px] flex gap-2.5"
        />
        <div className="mt-2 flex gap-2.5 text-[13px] text-lms-dark-muted">
          {course.modules.map((m, i) => (
            <span
              key={i}
              className={cn(
                "min-w-0 flex-1",
                i + 1 === next.moduleNumber && "font-bold text-white",
              )}
            >
              {m.title}
            </span>
          ))}
        </div>
        <RedLink href={stepHref(course.code, next)} className="mt-[30px]">
          {action}
        </RedLink>
      </div>
    </section>
  );
}

function Courses({ courses, pass }: Learning) {
  const t = useTranslations("Learn.home");
  const show = useSearchParams().get("show");
  const filter = FILTERS.find((f) => f === show) ?? "all";
  const shown = courses.filter(
    (c) => filter === "all" || (filter === "completed") === Boolean(c.completedAt),
  );

  function pick(value: (typeof FILTERS)[number]) {
    const url = value === "all" ? window.location.pathname : `?show=${value}`;
    // Next.js follows this without asking the server again.
    window.history.replaceState(null, "", url);
  }

  return (
    <section aria-labelledby="your-courses" className="min-w-0 flex-[999_1_640px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="your-courses" className="text-[26px] font-bold tracking-[-0.4px]">
          {t("yourCourses")}
        </h2>
        <div className="flex gap-1.5">
          {FILTERS.map((value) => (
            <Chip key={value} on={filter === value} onClick={() => pick(value)}>
              {t(`filter.${value}`)}
            </Chip>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className={cn(CARD, "mt-[18px] p-6 text-[15px] text-lms-muted")}>{t("noneShown")}</p>
      ) : (
        <ul className="mt-[18px] flex flex-col gap-3.5">
          {shown.map((course) => (
            <li key={course.code}>
              <CourseRow course={course} pass={pass} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CourseRow({ course, pass }: { course: LearningCourse; pass: LearningPass | null }) {
  const t = useTranslations("Learn.home");
  const date = useShortDate();
  const { completedAt, next, access, locked, category } = course;
  const steps = t("steps", countSteps(course.modules));
  const endsIn = courseEndsInDays(course, pass);
  // A certificate stays the student's when the access ends.
  const [href, action] = next
    ? [stepHref(course.code, next), t(isStarted(course) ? "resume" : "start")]
    : course.certificate.status === "issued"
      ? ["/learn/certificates", t("viewCertificate")]
      : locked && course.published
        ? [`/learn/courses/${course.code}`, t("getAccess")]
        : [];
  const ways = access.map(({ source, expiresAt }) =>
    expiresAt ? t(`accessUntil.${source}`, { date: date(expiresAt) }) : t(`access.${source}`),
  );
  const notes = [
    steps,
    ...(locked ? [t(`locked.${locked}`)] : ways),
    ...(course.certificate.status === "awaiting_approval" ? [t("awaitingApproval")] : []),
  ];

  return (
    <article className={cn(CARD, "flex flex-wrap items-center gap-x-6 gap-y-4 px-6 py-[22px]")}>
      <span
        className={cn(
          "flex size-16 flex-none items-center justify-center rounded-[16px] text-[18px] font-bold text-white",
          CATEGORY_BG[category],
        )}
      >
        {category}
      </span>
      <div className="min-w-0 flex-[1_1_320px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-[18px] font-bold tracking-normal">{course.title}</h3>
          {endsIn !== null ? <EndsSoon days={endsIn} /> : null}
        </div>
        <p className="mt-1 text-[14px] text-lms-muted">
          {completedAt
            ? t("completedOn", { date: date(completedAt) })
            : next
              ? t("next", { title: next.title })
              : null}
        </p>
        <StepTrack
          modules={course.modules}
          label={steps}
          done={CATEGORY_BG[category]}
          empty="bg-lms-track"
          className="mt-3.5 flex gap-2"
        />
        <p className="mt-2 text-[13px] text-lms-muted">{notes.join(" · ")}</p>
      </div>
      {href ? (
        <Button
          asChild
          variant="outline"
          className="h-[46px] border-lms-control px-5 text-[15px] font-bold"
        >
          <Link href={href}>
            {action}
            <span className="sr-only">: {course.title}</span>
          </Link>
        </Button>
      ) : null}
    </article>
  );
}

function EndsSoon({ days }: { days: number }) {
  const t = useTranslations("Learn.home");
  return (
    <span className="rounded-full bg-lms-red-tint px-2.5 py-0.5 text-[13px] font-bold text-lms-red-deep">
      {t("endsIn", { days })}
    </span>
  );
}

function CertificateGoal({ course }: { course: LearningCourse }) {
  const t = useTranslations("Learn.home");
  const c = course.certificate;
  const rows = [
    [t("finishLessons"), t("of", { done: c.lessonsDone, total: c.lessons })],
    ...(c.quizzes
      ? [[t("passQuizzes"), t("of", { done: c.quizzesPassed, total: c.quizzes })]]
      : []),
    ...(c.finalQuiz ? [[t("passFinal"), t(`finalQuiz.${c.finalQuiz}`)]] : []),
  ];
  return (
    <section className={cn(CARD, "p-6")}>
      <h2 className="text-[20px] font-bold tracking-normal">
        {t("earn", { category: course.category })}
      </h2>
      <dl className="mt-4 flex flex-col gap-3.5 text-[15px] leading-[1.45]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {c.remainingSeconds > 0 ? (
        <p className="mt-[18px] border-t border-lms-line pt-4 text-sm leading-normal text-lms-muted">
          {t("videoLeft", { minutes: Math.ceil(c.remainingSeconds / 60) })}
        </p>
      ) : null}
    </section>
  );
}

function Access({ courses, pass }: { courses: LearningCourse[]; pass: LearningPass | null }) {
  const t = useTranslations("Learn.home");
  const date = useShortDate();
  const single = (source: "purchase" | "grant") =>
    courses.flatMap(({ title, access }) =>
      access
        .filter((a) => a.source === source)
        .map(({ expiresAt }) =>
          expiresAt ? t("boughtUntil", { title, date: date(expiresAt) }) : title,
        ),
    );
  const passEndsIn = pass ? endsInDays(passEnd(pass)) : null;
  const blocks = [
    ...(pass
      ? [
          {
            title: t("access.pass"),
            endsIn: passEndsIn,
            lines: [
              `${t("included", { count: pass.courseCount })} ${t(`pass.${pass.status}`, {
                date: date(passEnd(pass)),
              })}`,
            ],
          },
        ]
      : []),
    { title: t("boughtAlone"), lines: single("purchase"), endsIn: null },
    { title: t("access.grant"), lines: single("grant"), endsIn: null },
  ].filter((block) => block.lines.length > 0);
  return (
    <section className={cn(CARD, "p-6")}>
      <h2 className="text-[20px] font-bold tracking-normal">{t("yourAccess")}</h2>
      {blocks.map(({ title, lines, endsIn }, i) => (
        <div
          key={title}
          className={cn(
            "text-[15px] leading-normal",
            i ? "mt-3.5 border-t border-lms-line pt-3.5" : "mt-4",
          )}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h3 className="font-bold tracking-normal">{title}</h3>
            {endsIn !== null ? <EndsSoon days={endsIn} /> : null}
          </div>
          {lines.map((line) => (
            <p key={line} className="text-lms-muted">
              {line}
            </p>
          ))}
        </div>
      ))}
      <Link
        href={pass ? "/learn/pass" : "/learn/library"}
        className="mt-2.5 inline-flex min-h-11 items-center rounded text-[15px] font-bold text-lms-red-deep underline outline-none hover:text-ink focus-visible:ring-3 focus-visible:ring-ring"
      >
        {t(pass ? "passCovers" : "browse")}
      </Link>
    </section>
  );
}

export function MyLearningSkeleton() {
  const t = useTranslations("Learn.home");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="h-11 w-full max-w-[460px] rounded-xl bg-lms-track" />
      <div className="mt-6 h-[385px] rounded-[28px] bg-lms-track max-md:h-[554px]" />
      <div className="mt-12 flex flex-wrap gap-8">
        <div className="flex flex-[999_1_640px] flex-col gap-3.5">
          <div className="mb-1 h-11 w-44 rounded-xl bg-lms-track" />
          {[0, 1, 2].map((i) => (
            <div key={i} className={cn(CARD, "h-[137px]")} />
          ))}
        </div>
        <div className="flex flex-[1_1_340px] flex-col gap-5">
          <div className={cn(CARD, "h-60")} />
          <div className={cn(CARD, "h-72")} />
        </div>
      </div>
    </div>
  );
}
