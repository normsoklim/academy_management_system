"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { getLesson, getOnlineCourse } from "../api";
import { FocusHeading } from "./FocusHeading";
import { LearnPage } from "./LearnPage";
import { LessonPlayer } from "./LessonPlayer";
import { CourseSkeleton, Offer } from "./OnlineCoursePage";

export function LessonPage() {
  const t = useTranslations("Learn.lesson");
  const params = useParams<{ code: string; id: string }>();
  const code = decodeURIComponent(params.code);
  const id = decodeURIComponent(params.id);
  const load = useCallback(() => getLesson(code, id), [code, id]);
  return (
    <LearnPage
      title={t("title")}
      load={load}
      skeleton={<LessonSkeleton />}
      missing={{ title: t("missingTitle"), text: t("missingText") }}
      denied={<LessonClosed code={code} />}
    >
      {(lesson) => (
        <LessonPlayer
          key={`${lesson.code}/${lesson.id}`}
          lesson={lesson}
          closed={<LessonClosed code={code} focus />}
        />
      )}
    </LearnPage>
  );
}

/** P3.3-07: why the course is closed, and how to open it. Nothing about the lesson itself. */
export function LessonClosed({ code, focus = false }: { code: string; focus?: boolean }) {
  const t = useTranslations("Learn.lesson");
  const load = useCallback(() => getOnlineCourse(code), [code]);
  return (
    <LearnPage title={t("closedTitle")} load={load} skeleton={<CourseSkeleton />}>
      {(course) => (
        <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
          <div className="min-w-0 flex-[999_1_560px] max-[701px]:basis-full">
            <FocusHeading
              focus={focus}
              className="text-[40px] leading-[1.1] font-bold tracking-[-1px]"
            >
              {t("closedTitle")}
            </FocusHeading>
            <p className="mt-3 text-[18px] font-bold">{course.title}</p>
            <p className="mt-2 text-base leading-[1.6] text-lms-body">{t("closedText")}</p>
          </div>
          <Offer course={course} />
        </div>
      )}
    </LearnPage>
  );
}

export function LessonSkeleton() {
  const t = useTranslations("Learn.lesson");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="mb-5 h-[52px] rounded-[22px] bg-lms-dark min-[701px]:h-[68px] lg:hidden" />
      <div className="grid items-start gap-x-5 gap-y-8 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="min-w-0 min-[701px]:rounded-[22px] min-[701px]:border min-[701px]:border-lms-line min-[701px]:bg-white min-[701px]:p-5 lg:col-start-2 lg:row-start-1">
          <div className="aspect-video rounded-[22px] bg-lms-track" />
          <div className="mt-7 h-10 max-w-[420px] rounded-xl bg-lms-track" />
        </div>
        <div className="h-[600px] rounded-[22px] border border-lms-line bg-white" />
      </div>
    </div>
  );
}
