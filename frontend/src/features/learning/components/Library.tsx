"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { CATEGORIES, getLibrary, type Library as LibraryData, type LibraryCourse } from "../api";
import { hoursMinutes, price } from "../format";
import { countSteps, isStarted, stepHref } from "../steps";
import { Chip } from "./Chip";
import { LearnPage } from "./LearnPage";
import { CATEGORY_BG, StepTrack } from "./StepTrack";

// LMS design screen 2 (P3.1-08): every online course, with what this student can open.
export function Library() {
  const t = useTranslations("Learn.library");
  return (
    <LearnPage title={t("title")} load={getLibrary} skeleton={<LibrarySkeleton />}>
      {(data) => <Content {...data} />}
    </LearnPage>
  );
}

// shortcut: filters run in the browser over the whole list, move them to the API past ~100 courses.
function Content({ courses, pass, passOffer }: LibraryData) {
  const t = useTranslations("Learn.library");
  const params = useSearchParams();
  const category = CATEGORIES.find((c) => c === params.get("category")) ?? null;
  const openOnly = params.get("access") === "open";
  // Kept here too: the address follows a moment later, which would drop fast typing.
  const [q, setQ] = useState(params.get("q") ?? "");
  const box = useRef<HTMLInputElement>(null);

  // A link to this page, or Back, changes the address without a new mount. The address bar is read
  // because `params` can be a few keystrokes late.
  useEffect(() => {
    const inUrl = new URLSearchParams(window.location.search).get("q") ?? "";
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address bar is outside React
    setQ((typed) => (typed.trim() === inUrl ? typed : inUrl));
  }, [params]);

  function setParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(changes))
      if (value) next.set(key, value);
      else next.delete(key);
    const query = next.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }
  function search(value: string) {
    setQ(value);
    setParams({ q: value.trim() });
  }

  const needle = q.trim().toLowerCase();
  const shown = courses.filter(
    (c) =>
      (!category || c.category === category) &&
      (!openOnly || c.access.length > 0) &&
      `${c.title} ${c.trainer.name}`.toLowerCase().includes(needle),
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <div className="flex-[1_1_520px]">
          <h1 className="text-[44px] leading-[1.08] font-bold tracking-[-1.1px] max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]">
            {t("title")}
          </h1>
          <p className="mt-3 max-w-[560px] text-base leading-[1.6] text-lms-body">{t("lead")}</p>
        </div>
        <input
          ref={box}
          type="search"
          aria-label={t("search")}
          placeholder={t("searchPlaceholder")}
          value={q}
          onChange={(e) => search(e.target.value)}
          className="h-[50px] w-full flex-[0_1_380px] rounded-full border border-lms-control bg-white px-[22px] text-[15px] outline-none placeholder:text-lms-muted focus-visible:ring-3 focus-visible:ring-ring max-sm:text-base"
        />
      </div>
      <div className="mt-8 flex flex-wrap justify-between gap-x-8 gap-y-3.5">
        <div role="group" aria-label={t("department")} className="flex flex-wrap gap-1.5">
          <Chip className="bg-white" on={!category} onClick={() => setParams({ category: null })}>
            {t("all")}
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip
              key={c}
              className="bg-white"
              on={category === c}
              onClick={() => setParams({ category: c })}
            >
              {c}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label={t("access")} className="flex flex-wrap gap-1.5">
          <Chip className="bg-white" on={!openOnly} onClick={() => setParams({ access: null })}>
            {t("allCourses")}
          </Chip>
          <Chip className="bg-white" on={openOnly} onClick={() => setParams({ access: "open" })}>
            {t("openToMe")}
          </Chip>
        </div>
      </div>
      <p role="status" className="sr-only">
        {t("found", { count: shown.length })}
      </p>
      {shown.length > 0 ? (
        <ul className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-6">
          {shown.map((course) => (
            <li key={course.code} className="flex">
              <CourseCard course={course} passSold={Boolean(pass ?? passOffer)} />
            </li>
          ))}
        </ul>
      ) : courses.length === 0 ? (
        <Empty title={t("emptyTitle")} text={t("emptyText")} />
      ) : (
        <Empty title={t("noMatchTitle")} text={t("noMatchText")}>
          <Button
            variant="outline"
            onClick={() => {
              setQ("");
              setParams({ q: null, category: null, access: null });
              // This button goes away.
              box.current?.focus();
            }}
            className="mt-[18px] h-[46px] border-lms-control bg-white px-[22px] text-[15px] font-bold hover:border-lms-control"
          >
            {t("showAll")}
          </Button>
        </Empty>
      )}
      {!pass && passOffer ? <PassBanner {...passOffer} /> : null}
    </>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="mt-8 rounded-[20px] border border-lms-line bg-white px-6 py-14 text-center">
      <h2 className="text-[18px] leading-[1.3] font-bold tracking-normal">{title}</h2>
      <p className="mt-2 text-sm leading-normal text-lms-muted">{text}</p>
      {children}
    </div>
  );
}

function CourseCard({ course, passSold }: { course: LibraryCourse; passSold: boolean }) {
  const t = useTranslations("Learn.library");
  const tLocked = useTranslations("Learn.home.locked");
  const tCourse = useTranslations("Learn.course");
  const { access, locked, next, modules } = course;
  const open = access.length > 0;
  const bought = access.some((a) => a.source !== "pass");
  const started = isStarted(course);
  const [href, action] =
    open && next
      ? [stepHref(course.code, next), t(started ? "resume" : "start")]
      : course.certificateStatus === "issued"
        ? ["/learn/certificates", t("certificate")]
        : [`/learn/courses/${course.code}`, t("viewCourse")];
  const note = locked
    ? tLocked(locked)
    : course.completedAt
      ? t("completed")
      : started
        ? t("steps", countSteps(modules))
        : open
          ? t("notStarted")
          : passSold && course.published
            ? t(course.passEligible ? "orPass" : "notInPass")
            : null;
  const { hours, minutes } = hoursMinutes(course.durationSeconds);

  return (
    <article className="flex w-full flex-col overflow-hidden rounded-[22px] border border-lms-line bg-white">
      <div
        className={cn(
          "flex h-[168px] flex-col justify-between p-6 text-white",
          CATEGORY_BG[course.category],
        )}
      >
        <span className="text-[64px] leading-none font-bold tracking-[-2px]" lang="en">
          {course.category}
        </span>
        <StepTrack
          modules={modules}
          even
          bar="h-1.5"
          done="bg-white"
          empty="bg-white/32"
          className="flex gap-2"
        />
      </div>
      <div className="flex flex-1 flex-col px-6 pt-[22px] pb-6">
        <h2 className="text-xl leading-[1.25] font-bold tracking-normal">{course.title}</h2>
        <p className="mt-2 text-sm leading-normal text-lms-muted">{course.trainer.name}</p>
        <p className="text-sm leading-normal text-lms-muted">
          {t("size", { lessons: course.lessons, quizzes: course.quizzes })},{" "}
          {t(hours ? "hoursMinutes" : "minutes", { hours, minutes })}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-[22px]">
          <p className="text-[15px] leading-[1.35]">
            {locked === "revoked" || (!open && !course.published) ? null : (
              <>
                <strong
                  className={open ? "text-base leading-[1.35] text-lms-green" : "text-[22px]"}
                >
                  {open ? t(bought ? "yours" : "inPass") : price(course.yourPriceCents)}
                </strong>
                {!open && course.yourPriceCents < course.priceCents ? (
                  <s className="ml-2 text-[14px] text-lms-muted">
                    {tCourse("was", { price: price(course.priceCents) })}
                  </s>
                ) : null}
                <br />
              </>
            )}
            <span className="text-[14px] text-lms-muted">{note}</span>
          </p>
          <Button
            asChild
            variant="outline"
            className={cn(
              "h-[46px] border-ink px-[22px] text-[15px] font-bold hover:border-ink",
              open && "bg-ink text-white hover:bg-ink/85",
            )}
          >
            <Link href={href}>
              {action}
              <span className="sr-only">: {course.title}</span>
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}

function PassBanner({ priceCents, courseCount }: NonNullable<LibraryData["passOffer"]>) {
  const t = useTranslations("Learn.library");
  return (
    <section className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-[24px] bg-lms-dark px-9 py-8 text-white">
      <div>
        <h2 className="text-[26px] leading-[1.2] font-bold tracking-[-0.4px]">
          {t("passTitle", { count: courseCount, price: price(priceCents) })}
        </h2>
        <p className="mt-2 text-[16px] text-lms-dark-muted">{t("passText")}</p>
      </div>
      <Button
        asChild
        className="h-12 border-0 bg-lms-red px-[26px] text-base font-bold shadow-none hover:bg-lms-red-deep"
      >
        <Link href="/learn/pass">{t("seePass")}</Link>
      </Button>
    </section>
  );
}

export function LibrarySkeleton() {
  const t = useTranslations("Learn.library");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="h-12 w-full max-w-[320px] rounded-xl bg-lms-track" />
      <div className="mt-3 h-[51px] w-full max-w-[560px] rounded-xl bg-lms-track" />
      <div className="mt-8 h-11 w-full max-w-[446px] rounded-full bg-lms-track" />
      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-6">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[386px] rounded-[22px] border border-lms-line bg-white">
            <div className="h-[168px] rounded-t-[21px] bg-lms-track" />
          </div>
        ))}
      </div>
    </div>
  );
}
