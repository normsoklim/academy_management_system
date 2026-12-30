"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import type { OnlineLesson } from "@/features/learning/api";
import { FocusHeading } from "@/features/learning/components/FocusHeading";
import { Files, Lessons, Video } from "@/features/learning/components/LessonPlayer";
import { Question } from "@/features/learning/components/QuizPlayer";
import { usePlayback } from "@/features/learning/usePlayback";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../components/AdminPage";
import { useLoad } from "../payments/useLoad";
import { draftFilePath, getStudioCourse, type StudioCourseDetail } from "./api";
import { previewLesson } from "./preview";

// P3.1-07 "preview as student": the saved draft in the student's own lesson and quiz parts. It asks
// no student endpoint, so nothing is saved, counted or graded.
export function PreviewScreen({ code }: { code: string }) {
  const t = useTranslations("Admin.coursePreview");
  const load = useLoad(code, () => getStudioCourse(code));
  const course = load.data?.course;
  const step = useSearchParams().get("step");

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <Link
        href={`/admin/online-courses/${encodeURIComponent(code)}`}
        className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold hover:underline"
      >
        {t("back")}
      </Link>
      {course ? (
        <Preview course={course} stepId={step} />
      ) : load.error === undefined ? (
        <p role="status" className={cn(ADMIN_PANEL, "p-6 text-admin-muted")}>
          {t("loading")}
        </p>
      ) : (
        <div role="alert" className={cn(ADMIN_PANEL, "p-6")}>
          <h1 className="text-lg font-bold">{t(load.error === 404 ? "notFound" : "loadError")}</h1>
          {load.error === 404 ? null : (
            <Button
              type="button"
              variant="outline"
              className={cn(ADMIN_BTN_OUTLINE, "mt-4 h-11")}
              onClick={load.retry}
            >
              {t("retry")}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

function Preview({ course, stepId }: { course: StudioCourseDetail; stepId: string | null }) {
  const t = useTranslations("Admin.coursePreview");
  const lesson = previewLesson(course, stepId);
  const [moved, setMoved] = useState(false);
  const quiz = course.quizzes[lesson.id];
  return (
    <>
      <p className="rounded-md bg-admin-warn-bg px-4 py-3 text-sm font-semibold text-admin-warn-text">
        {t("notice")}
      </p>
      <p className="text-base font-bold">{course.title}</p>
      <div className="flex flex-wrap items-start gap-x-8 gap-y-10 rounded-[22px] bg-lms-bg">
        <div className="min-w-0 flex-[999_1_480px] max-[701px]:basis-full">
          {quiz ? (
            <QuizPreview key={lesson.id} lesson={lesson} questions={quiz} focus={moved} />
          ) : (
            <LessonPreview key={lesson.id} lesson={lesson} focus={moved} />
          )}
        </div>
        <Lessons
          lesson={lesson}
          className="max-[701px]:block"
          onOpen={(id) => {
            setMoved(true);
            setQuery({ step: id });
            window.scrollTo(0, 0);
          }}
        />
      </div>
    </>
  );
}

function LessonPreview({ lesson, focus }: { lesson: OnlineLesson; focus: boolean }) {
  const t = useTranslations("Admin.coursePreview");
  const tLesson = useTranslations("Learn.lesson");
  const playback = usePlayback(lesson, false);
  const [quality, setQuality] = useState<"auto" | "saver" | "high">("auto");
  const moduleTitle = lesson.syllabus[lesson.moduleNumber - 1]!.title;
  return (
    <>
      {lesson.durationSeconds ? (
        <Video
          playback={playback}
          moduleTitle={moduleTitle}
          quality={quality}
          setQuality={setQuality}
        />
      ) : (
        <p className={cn(ADMIN_PANEL, "p-6 text-admin-muted")}>{t("noVideo")}</p>
      )}
      <FocusHeading
        focus={focus}
        className="mt-6 text-[30px] leading-[1.12] font-bold tracking-[-0.6px] break-words max-[701px]:text-[26px]"
      >
        {lesson.title}
      </FocusHeading>
      <p className="mt-3 text-base leading-[1.6] text-lms-body">
        {tLesson("partOf", { title: moduleTitle })}
      </p>
      <Files lesson={lesson} className="" pathOf={(fileId) => draftFilePath(lesson.code, fileId)} />
    </>
  );
}

function QuizPreview({
  lesson,
  questions,
  focus,
}: {
  lesson: OnlineLesson;
  questions: StudioCourseDetail["quizzes"][string];
  focus: boolean;
}) {
  const t = useTranslations("Admin.coursePreview");
  const tQuiz = useTranslations("Learn.quiz");
  const [index, setIndex] = useState(0);
  const [turned, setTurned] = useState(focus);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const question = questions[index];
  const go = (to: number) => {
    setIndex(to);
    setTurned(true);
  };
  return (
    <div className={cn(ADMIN_PANEL, "p-5 sm:p-8")}>
      <p className="text-base font-bold break-words">{lesson.title}</p>
      {question ? (
        <>
          <p className="mt-2 text-base text-lms-body">
            {t("question", { n: index + 1, total: questions.length })}
          </p>
          <Question
            question={question}
            given={answers[question.id] ?? []}
            focus={turned}
            onChoose={(given) => setAnswers({ ...answers, [question.id]: given })}
          />
          <div className="mt-8 flex flex-wrap justify-between gap-3">
            {index > 0 ? (
              <Button
                type="button"
                variant="outline"
                className={cn(ADMIN_BTN_OUTLINE, "h-11")}
                onClick={() => go(index - 1)}
              >
                {tQuiz("previous")}
              </Button>
            ) : (
              <span />
            )}
            {index < questions.length - 1 ? (
              <Button
                type="button"
                variant="outline"
                className={cn(ADMIN_BTN_OUTLINE, "h-11")}
                onClick={() => go(index + 1)}
              >
                {tQuiz("next")}
              </Button>
            ) : (
              <p className="self-center text-sm text-admin-muted">{t("quizEnd")}</p>
            )}
          </div>
        </>
      ) : (
        <p className="mt-2 text-admin-muted">{t("noQuestions")}</p>
      )}
    </div>
  );
}
