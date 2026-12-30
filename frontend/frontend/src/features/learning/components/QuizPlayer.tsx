"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  getQuiz,
  saveAnswers,
  startQuiz,
  submitQuiz,
  type OnlineQuiz,
  type QuizAnswers,
} from "../api";
import { tryNumber, useShortDate } from "../format";
import { stepHref } from "../steps";
import { FocusHeading } from "./FocusHeading";
import { isNoAccess } from "./LearnPage";
import { PlayerBar, RED } from "./PlayerBar";

const OUTLINE = "border-lms-control bg-white px-[26px] text-base font-semibold";
type Notice = "startFailed" | "elsewhere" | null;

export const hasCode = (e: unknown, code: string) =>
  e instanceof ApiError && (e.body as { code?: string } | null)?.code === code;

// LMS design screen 7 (P3.4-04). The API grades: this page never knows a right answer before that.
export function QuizPlayer({
  quiz: loaded,
  closed,
  locked,
}: {
  quiz: OnlineQuiz;
  closed: ReactNode;
  /** A new step was added since: the final quiz waits for it. */
  locked: ReactNode;
}) {
  const t = useTranslations("Learn.quiz");
  const tSite = useTranslations("Metadata");
  const [quiz, setQuiz] = useState(loaded);
  // The first page load leaves the focus alone.
  const [moved, setMoved] = useState(false);
  const [denied, setDenied] = useState<"closed" | "locked">();
  const [notice, setNotice] = useState<Notice>(null);
  const [starting, setStarting] = useState(false);
  const pageTitle = `${quiz.title} | ${tSite("title")}`;
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);
  if (denied) return denied === "locked" ? locked : closed;

  const show = (next: OnlineQuiz, why: Notice = null) => {
    setQuiz(next);
    setMoved(true);
    setNotice(why);
    window.scrollTo(0, 0);
  };
  /** True when the error is dealt with: no way in any more, or handed in from another tab. */
  const handled = async (e: unknown) => {
    // Removed from the course meanwhile: loading again shows the "not found" page.
    if (hasCode(e, "quiz_not_found")) {
      window.location.reload();
      return true;
    }
    const isLocked = hasCode(e, "quiz_locked");
    if (isLocked || isNoAccess(e)) {
      setDenied(isLocked ? "locked" : "closed");
      return true;
    }
    if (!(e instanceof ApiError && e.status === 409)) return false;
    const now = await getQuiz(quiz).catch(() => null);
    if (now) show(now, "elsewhere");
    return now !== null;
  };
  const start = async () => {
    setStarting(true);
    setNotice(null);
    try {
      show(await startQuiz(quiz));
    } catch (e) {
      if (!(await handled(e))) setNotice("startFailed");
    } finally {
      setStarting(false);
    }
  };

  const n = tryNumber(quiz);
  return (
    <>
      <PlayerBar href={`/learn/courses/${quiz.code}`} back={t("toLessons")} title={quiz.title}>
        {quiz.state === "done" || n === 0 ? null : (
          <p className="text-[15px] whitespace-nowrap text-lms-dark-muted max-[701px]:ml-auto max-[701px]:pl-2">
            {t("try", { n, total: quiz.triesPerDay ?? 0 })}
          </p>
        )}
      </PlayerBar>
      <div className="mx-auto mt-8 max-w-[752px] min-[701px]:mt-12">
        {notice ? (
          <p role="alert" className="mb-6 rounded-2xl bg-lms-red-tint px-5 py-4 text-base">
            {t(notice)}
          </p>
        ) : null}
        {quiz.attempt ? (
          <Asking
            key={quiz.attempt.id}
            quiz={quiz}
            attempt={quiz.attempt}
            focus={moved}
            onGraded={show}
            handled={handled}
          />
        ) : (
          <Result quiz={quiz} focus={moved} starting={starting} onStart={start} />
        )}
      </div>
    </>
  );
}

const Bars = ({ colors }: { colors: string[] }) => (
  <div aria-hidden="true" className="flex gap-1.5">
    {colors.map((color, i) => (
      <span key={i} className={cn("h-2 flex-1 rounded", color)} />
    ))}
  </div>
);

/** One question with its options. */
export function Question({
  question,
  given,
  focus,
  onChoose,
}: {
  question: NonNullable<OnlineQuiz["attempt"]>["questions"][number];
  given: string[];
  focus: boolean;
  /** Gets every option that is chosen now. */
  onChoose: (options: string[]) => void;
}) {
  const t = useTranslations("Learn.quiz");
  const choose = (option: string, on: boolean) =>
    onChoose(
      question.kind === "single"
        ? [option]
        : on
          ? [...given, option]
          : given.filter((id) => id !== option),
    );
  return (
    <fieldset className="mt-3 min-w-0">
      <legend className="p-0">
        <FocusHeading
          key={question.id}
          focus={focus}
          className="text-[34px] leading-[1.18] font-bold tracking-[-0.7px] max-[701px]:text-[26px]"
        >
          {question.text}
        </FocusHeading>
      </legend>
      {question.kind === "multiple" ? (
        <p className="mt-3 text-base text-lms-body">{t("chooseAll")}</p>
      ) : null}
      <div className="mt-7 grid gap-3">
        {question.options.map((option) => (
          <label
            key={option.id}
            className="flex min-h-16 cursor-pointer items-center gap-4 rounded-2xl border-2 border-lms-line bg-white px-5 py-3 text-[17px] leading-[1.4] hover:border-lms-control has-checked:border-lms-dark has-checked:font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring"
          >
            <input
              type={question.kind === "single" ? "radio" : "checkbox"}
              name={question.id}
              checked={given.includes(option.id)}
              onChange={(e) => choose(option.id, e.target.checked)}
              className="size-[22px] shrink-0 cursor-pointer accent-lms-dark outline-none"
            />
            {option.text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Asking({
  quiz,
  attempt,
  focus,
  onGraded,
  handled,
}: {
  quiz: OnlineQuiz;
  attempt: NonNullable<OnlineQuiz["attempt"]>;
  focus: boolean;
  onGraded: (quiz: OnlineQuiz) => void;
  handled: (e: unknown) => Promise<boolean>;
}) {
  const t = useTranslations("Learn.quiz");
  const { questions } = attempt;
  const [answers, setAnswers] = useState<QuizAnswers>(attempt.answers);
  const [index, setIndex] = useState(() => {
    const open = questions.findIndex((q) => !attempt.answers[q.id]?.length);
    return open < 0 ? questions.length - 1 : open;
  });
  const [turned, setTurned] = useState(focus);
  const [unsaved, setUnsaved] = useState(false);
  const [asking, setAsking] = useState(false);
  const [sending, setSending] = useState<"no" | "yes" | "failed">("no");
  // Saves go one after the other, so an older one never arrives last. Handing in stops them.
  const saves = useRef<Promise<void>>(Promise.resolve());
  const newest = useRef(answers);
  const stopped = useRef(false);

  const question = questions[index]!;
  const given = answers[question.id] ?? [];
  const last = index === questions.length - 1;

  const choose = (options: string[]) => {
    const next = { ...newest.current, [question.id]: options };
    newest.current = next;
    setAnswers(next);
    saves.current = saves.current.then(async () => {
      // A newer choice is waiting in the queue and carries this one too.
      if (stopped.current || newest.current !== next) return;
      try {
        await saveAnswers(quiz, attempt.id, next);
        setUnsaved(false);
      } catch (e) {
        if (stopped.current || (await handled(e))) return;
        setUnsaved(true);
      }
    });
  };
  const go = (to: number) => {
    setIndex(to);
    setTurned(true);
    window.scrollTo(0, 0);
  };
  const submit = async () => {
    stopped.current = true;
    setSending("yes");
    try {
      onGraded(await submitQuiz(quiz, attempt.id, answers));
    } catch (e) {
      if (await handled(e)) return;
      stopped.current = false;
      setSending("failed");
    }
  };

  return (
    <>
      <Bars
        colors={questions.map((q, i) =>
          i === index ? "bg-[#a79ae3]" : answers[q.id]?.length ? "bg-lms-ai" : "bg-lms-track",
        )}
      />
      <p className="mt-7 text-base text-lms-body">
        {t("progress", {
          n: index + 1,
          total: questions.length,
          mark: quiz.passMark,
        })}
      </p>
      <Question question={question} given={given} focus={turned} onChoose={choose} />
      <p role="status" className="mt-4 text-[15px] text-lms-body empty:hidden">
        {unsaved ? t("unsaved") : null}
      </p>
      <div className="mt-8 flex flex-wrap justify-between gap-3">
        {index > 0 ? (
          <Button variant="outline" className={OUTLINE} onClick={() => go(index - 1)}>
            {t("previous")}
          </Button>
        ) : (
          <span />
        )}
        <Button
          className={cn(RED, "disabled:bg-lms-rule disabled:text-lms-muted disabled:opacity-100")}
          disabled={given.length === 0}
          onClick={() => (last ? setAsking(true) : go(index + 1))}
        >
          {t(last ? "finish" : "next")}
        </Button>
      </div>

      <Dialog open={asking} onOpenChange={(open) => sending !== "yes" && setAsking(open)}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{t("confirmTitle")}</DialogTitle>
            <DialogDescription className="text-base">
              {quiz.triesLeft === null
                ? t("confirmNoLimit")
                : t("confirmText", { left: quiz.triesLeft })}
            </DialogDescription>
          </DialogHeader>
          {sending === "failed" ? (
            <p role="alert" className="text-base text-lms-red-deep">
              {t("submitFailed")}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              className={OUTLINE}
              disabled={sending === "yes"}
              onClick={() => setAsking(false)}
            >
              {t("keepWorking")}
            </Button>
            <Button className={RED} disabled={sending === "yes"} onClick={submit}>
              {t(sending === "yes" ? "sending" : "handIn")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Result({
  quiz,
  focus,
  starting,
  onStart,
}: {
  quiz: OnlineQuiz;
  focus: boolean;
  starting: boolean;
  onStart: () => void;
}) {
  const t = useTranslations("Learn.quiz");
  const date = useShortDate();
  const { result, syllabus, moduleNumber } = quiz;
  const passed = quiz.state === "done";

  // What to do after a pass: the first open step after this quiz, else one that was skipped.
  const steps = syllabus.flatMap((m, i) => m.steps.map((s) => ({ ...s, module: i + 1 })));
  const here = steps.findIndex((s) => s.id === quiz.id);
  const next = [...steps.slice(here + 1), ...steps.slice(0, here)].find((s) => s.state === "open");
  const newModule = next !== undefined && next.module > moduleNumber;
  const lesson = syllabus[moduleNumber - 1]!.steps.find((s) => s.kind === "lesson");

  return (
    <>
      {result ? (
        <Bars
          colors={
            result.review
              ? result.review.map((r) => (r.right ? "bg-lms-green" : "bg-lms-red"))
              : [result.passed ? "bg-lms-green" : "bg-lms-red"]
          }
        />
      ) : null}
      <FocusHeading
        focus={focus}
        className="mt-7 text-[52px] leading-[1.08] font-bold tracking-[-1.5px] max-[701px]:text-[38px]"
      >
        {result ? t("score", { right: result.right, total: result.questionCount }) : t("passed")}
      </FocusHeading>
      <p className="mt-3 text-[18px] leading-[1.6] text-lms-body">
        {passed
          ? !next
            ? t("passedAll")
            : newModule
              ? t("passedModule", { n: next.module, title: syllabus[next.module - 1]!.title })
              : t("passedNext", { title: next.title })
          : quiz.nextTryAt
            ? t("failedTomorrow", { mark: quiz.passMark, date: date(quiz.nextTryAt) })
            : quiz.triesLeft === null
              ? t("failedNoLimit", { mark: quiz.passMark })
              : t("failed", { mark: quiz.passMark, left: quiz.triesLeft })}
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        {passed ? (
          <Button asChild className={RED}>
            <Link href={next ? stepHref(quiz.code, next) : "/learn"}>
              {t(!next ? "toLearning" : newModule ? "startModule" : "continue")}
            </Link>
          </Button>
        ) : (
          <>
            {quiz.nextTryAt ? null : (
              <Button className={RED} disabled={starting} onClick={onStart}>
                {t("tryAgain")}
              </Button>
            )}
            <Button asChild variant="outline" className={OUTLINE}>
              <Link
                href={
                  lesson && !quiz.final
                    ? stepHref(quiz.code, lesson)
                    : `/learn/courses/${quiz.code}`
                }
              >
                {t("watchAgain")}
              </Link>
            </Button>
          </>
        )}
      </div>

      {result?.review ? (
        <section className="mt-12">
          <h2 className="text-[22px] font-bold">{t("answers")}</h2>
          <ul className="mt-3">
            {result.review.map((r) => (
              <li key={r.questionId} className="flex gap-4 border-t border-lms-rule py-5">
                <span
                  className={cn(
                    "w-[58px] shrink-0 text-[15px] leading-[1.6] font-bold",
                    r.right ? "text-lms-green" : "text-lms-red-deep",
                  )}
                >
                  {t(r.right ? "right" : "wrong")}
                </span>
                <div className="min-w-0">
                  <p className="text-base leading-[1.5] font-semibold">{r.text}</p>
                  {r.answer ? (
                    <p className="mt-1 text-[15px] leading-[1.6] text-lms-body">
                      {r.right ? "" : `${t("rightAnswer")} `}
                      {r.answer.join("; ")}
                    </p>
                  ) : null}
                  {r.lookAgain ? (
                    <p className="mt-1 text-[15px] leading-[1.6] text-lms-body">
                      {t("lookAgain", { topic: r.lookAgain })}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : result && !passed ? (
        <p className="mt-10 text-base leading-[1.6] text-lms-body">{t("scoreOnly")}</p>
      ) : null}
    </>
  );
}
