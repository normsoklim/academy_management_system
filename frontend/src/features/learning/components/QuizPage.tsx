"use client";

import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import { getQuiz, startQuiz } from "../api";
import { LearnPage } from "./LearnPage";
import { LessonClosed } from "./LessonPage";
import { RED } from "./PlayerBar";
import { hasCode, QuizPlayer } from "./QuizPlayer";

/** Null while the final quiz waits for the other steps. */
async function openQuiz(code: string, id: string) {
  try {
    const quiz = await getQuiz({ code, id });
    // Nothing to show yet, so the first try starts. A try only counts when it is handed in.
    // Never a timed one: its clock would run before the student has read that there is one.
    if (quiz.state === "done" || quiz.attempt || quiz.result || quiz.minutes !== null) return quiz;
    return await startQuiz(quiz);
  } catch (e) {
    if (hasCode(e, "quiz_locked")) return null;
    throw e;
  }
}

export function QuizPage() {
  const t = useTranslations("Learn.quiz");
  const params = useParams<{ code: string; id: string }>();
  const code = decodeURIComponent(params.code);
  const id = decodeURIComponent(params.id);
  const load = useCallback(() => openQuiz(code, id), [code, id]);
  return (
    <LearnPage
      title={t("title")}
      load={load}
      skeleton={<QuizSkeleton />}
      missing={{ title: t("missingTitle"), text: t("missingText") }}
      denied={<LessonClosed code={code} />}
    >
      {(quiz) =>
        quiz ? (
          <QuizPlayer
            key={`${quiz.code}/${quiz.id}/${quiz.attempt?.id}/${quiz.result?.attemptId}/${quiz.triesLeft}`}
            quiz={quiz}
            closed={<LessonClosed code={code} focus />}
            locked={<QuizLocked code={code} focus />}
          />
        ) : (
          <QuizLocked code={code} />
        )
      }
    </LearnPage>
  );
}

/** `focus` when it takes the place of a quiz that was open. */
function QuizLocked({ code, focus = false }: { code: string; focus?: boolean }) {
  const t = useTranslations("Learn.quiz");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) heading.current?.focus();
  }, [focus]);
  return (
    <>
      <h1
        ref={heading}
        tabIndex={-1}
        className="text-[40px] leading-[1.1] font-bold tracking-[-1px] outline-none"
      >
        {t("lockedTitle")}
      </h1>
      <p className="mt-3 mb-7 text-base leading-[1.6] text-lms-body">{t("lockedText")}</p>
      <Button asChild className={RED}>
        <Link href={`/learn/courses/${code}`}>{t("toLessons")}</Link>
      </Button>
    </>
  );
}

export function QuizSkeleton() {
  const t = useTranslations("Learn.quiz");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="h-[52px] rounded-[22px] bg-lms-dark min-[701px]:h-[68px]" />
      <div className="mx-auto mt-8 max-w-[752px] min-[701px]:mt-12">
        <div className="h-2 rounded bg-lms-track" />
        <div className="mt-7 h-12 max-w-[520px] rounded-xl bg-lms-track" />
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="mt-3 h-16 rounded-2xl bg-white" />
        ))}
      </div>
    </div>
  );
}
