"use client";

import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/admin/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
} from "../components/AdminPage";
import { useLoad } from "../payments/useLoad";
import { getCourseResults, type CourseResults } from "./api";
import { StepChart } from "./StepChart";

const DASH = "-";
const percent = (part: number, whole: number) =>
  whole ? `${Math.round((part / whole) * 100)}%` : DASH;
const CARD = cn(ADMIN_PANEL, "min-w-0 rounded-[20px] p-5 md:px-6");

// P3.0-07k: how far learners get in one course.
export function ResultsScreen({ code }: { code: string }) {
  const t = useTranslations("Admin.onlineResults");
  const load = useLoad(code, () => getCourseResults(code).then((r) => r.results));
  const results = load.data;

  const links = (
    <>
      <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
        <Link href="/admin/online-courses">{t("back")}</Link>
      </Button>
      {load.error === 404 ? null : (
        <>
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <Link href={`/admin/online-courses/${code}/students`}>{t("students")}</Link>
          </Button>
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <Link href={`/admin/online-courses/${code}`}>{t("edit")}</Link>
          </Button>
        </>
      )}
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("title")}
        subtitle={
          results
            ? t("subtitle", { course: results.title, date: formatCourseDate(results.asOf) })
            : undefined
        }
        actions={links}
      />
      {load.error === 404 ? (
        <div role="alert" className={CARD}>
          <h2 className="text-lg font-bold">{t("notFoundTitle")}</h2>
          <p className="mt-1 text-sm text-admin-muted">{t("notFoundText")}</p>
        </div>
      ) : load.error !== undefined ? (
        <div role="alert" className={cn(CARD, "border-destructive/40")}>
          <p className="flex items-start gap-3 text-lg font-bold">
            <AlertTriangleIcon aria-hidden="true" className="mt-1 size-5 text-destructive" />
            {t("loadError")}
          </p>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-4 h-11", ADMIN_BTN_OUTLINE)}
            onClick={load.retry}
          >
            <RefreshCwIcon aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      ) : !results ? (
        <p role="status" className={cn(CARD, "text-sm text-admin-muted")}>
          {t("loading")}
        </p>
      ) : results.learners === 0 ? (
        <div className={CARD}>
          <h2 className="text-lg font-bold">{t("emptyTitle")}</h2>
          <p className="mt-1 text-sm text-admin-muted">{t("emptyText")}</p>
        </div>
      ) : (
        <Figures results={results} />
      )}
    </section>
  );
}

function Figures({ results }: { results: CourseResults }) {
  const t = useTranslations("Admin.onlineResults");
  const drop = results.biggestDrop;
  const dropStep = results.modules.flatMap((m) => m.steps).find((s) => s.id === drop?.stepId);

  return (
    <>
      {/* Five cards: the last row is filled at every width, 2+2+1 and 3+2. */}
      <div className="grid grid-cols-2 gap-3 max-md:[&>*:last-child]:col-span-2 sm:gap-4 md:max-xl:grid-cols-6 md:max-xl:[&>*]:col-span-2 md:max-xl:[&>*:nth-child(n+4)]:col-span-3 xl:grid-cols-5">
        <AdminStatCard
          label={t("stats.active")}
          value={results.activeLast30Days}
          hint={t("stats.ofLearners", { count: results.learners })}
        />
        <AdminStatCard label={t("stats.lessons")} value={results.lessonsFinished} />
        <AdminStatCard
          label={t("stats.quizPass")}
          value={results.quizPassPercent === null ? DASH : `${results.quizPassPercent}%`}
        />
        <AdminStatCard
          label={t("stats.finished")}
          value={results.finished}
          hint={t("stats.completion", { percent: percent(results.finished, results.learners) })}
        />
        <AdminStatCard
          label={t("stats.averageDays")}
          value={
            results.averageDaysToFinish === null
              ? DASH
              : t("stats.days", { count: results.averageDaysToFinish })
          }
          hint={t("stats.averageDaysHint")}
        />
      </div>
      <section aria-labelledby="steps-title" className={CARD}>
        <h2 id="steps-title" className="text-lg leading-snug font-bold break-words">
          {drop && dropStep ? t("drop.title", { step: dropStep.title }) : t("stepsTitle")}
        </h2>
        {drop && dropStep ? (
          <p className="mt-1 text-sm text-admin-muted">
            {t("drop.text", { before: drop.before, after: drop.after })}
          </p>
        ) : null}
        <div className="mt-5">
          <StepChart
            modules={results.modules}
            learners={results.learners}
            dropStepId={dropStep?.id}
          />
        </div>
      </section>
      <section aria-labelledby="quizzes-title" className={CARD}>
        <h2 id="quizzes-title" className="text-lg font-bold">
          {t("quizzes.title")}
        </h2>
        {results.quizzes.length === 0 ? (
          <p className="mt-2 text-sm text-admin-muted">{t("quizzes.empty")}</p>
        ) : (
          <div
            role="group"
            aria-labelledby="quizzes-title"
            tabIndex={0}
            className="relative mt-3 overflow-x-auto rounded-md outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
          >
            <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
              <caption className="sr-only">{t("quizzes.title")}</caption>
              <thead>
                <tr className="border-b border-admin-border text-admin-muted [&>th]:px-2 [&>th]:py-2">
                  {(
                    [
                      "quiz",
                      "took",
                      "attempts",
                      "average",
                      "firstTry",
                      "passed",
                      "mostMissed",
                    ] as const
                  ).map((key) => (
                    <th key={key} scope="col">
                      {t(`quizzes.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {results.quizzes.map((quiz) => (
                  <tr key={quiz.id} className="border-b border-admin-line [&>*]:px-2 [&>*]:py-3">
                    <th scope="row" className="font-semibold">
                      {quiz.title}
                    </th>
                    <td className="tabular-nums">{quiz.took}</td>
                    <td className="tabular-nums">{quiz.attempts}</td>
                    <td className="tabular-nums">
                      {quiz.averagePercent === null ? DASH : `${quiz.averagePercent}%`}
                    </td>
                    <td className="tabular-nums whitespace-nowrap">
                      {quiz.took
                        ? `${quiz.passedFirstTry} (${percent(quiz.passedFirstTry, quiz.took)})`
                        : DASH}
                    </td>
                    <td className="tabular-nums">{quiz.passed}</td>
                    <td>{quiz.mostMissed ?? DASH}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
