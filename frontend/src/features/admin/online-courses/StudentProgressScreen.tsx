"use client";

import { CheckCircle2Icon, CircleDashedIcon, CircleIcon } from "lucide-react";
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
import { LoadError } from "../promotions/LoadError";
import { getStudentProgress, type StudentProgress } from "./api";

const CARD = cn(ADMIN_PANEL, "min-w-0 rounded-[20px] p-5 md:px-6");
type Step = StudentProgress["modules"][number]["steps"][number];

// D59: one student in one online course. No contact details, payments or answers.
export function StudentProgressScreen({ code, studentId }: { code: string; studentId: string }) {
  const t = useTranslations("Admin.onlineStudents");
  const load = useLoad(`${code}/${studentId}`, () =>
    getStudentProgress(code, studentId).then((r) => r.progress),
  );
  const progress = load.data;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={progress?.name ?? t("detail.title")}
        subtitle={
          progress
            ? t("detail.subtitle", { id: progress.studentId, course: progress.course.title })
            : undefined
        }
        actions={
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <Link href={`/admin/online-courses/${code}/students`}>{t("detail.back")}</Link>
          </Button>
        }
      />
      {load.error === 404 ? (
        <LoadError
          title={t("detail.notFoundTitle")}
          text={t("detail.notFoundText")}
          retry={t("retry")}
        />
      ) : load.error !== undefined ? (
        <LoadError
          title={t("detail.loadErrorTitle")}
          text={t("loadErrorText")}
          retry={t("retry")}
          onRetry={load.retry}
        />
      ) : !progress ? (
        <p role="status" className={cn(CARD, "text-sm text-admin-muted")}>
          {t("detail.loading")}
        </p>
      ) : (
        <Figures progress={progress} />
      )}
    </section>
  );
}

function Figures({ progress }: { progress: StudentProgress }) {
  const t = useTranslations("Admin.onlineStudents");
  return (
    <>
      {progress.canOpen ? null : (
        <p className="rounded-md bg-admin-warn-bg px-4 py-3 text-sm font-semibold text-admin-warn-text">
          {t("detail.accessEnded")}
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <AdminStatCard
          label={t("detail.stepsDone")}
          value={t("progress", { done: progress.stepsDone, total: progress.steps })}
        />
        <AdminStatCard
          label={t("columns.finished")}
          value={progress.completedAt ? formatCourseDate(progress.completedAt) : t("notFinished")}
        />
        <AdminStatCard
          label={t("columns.lastActive")}
          value={progress.lastActiveAt ? formatCourseDate(progress.lastActiveAt) : t("notRecorded")}
        />
        <AdminStatCard
          label={t("detail.certificate")}
          value={t(`detail.certificateStatus.${progress.certificateStatus}`)}
        />
      </div>
      {progress.modules.map((module, i) => (
        <section key={i} aria-labelledby={`module-${i}`} className={CARD}>
          <h2 id={`module-${i}`} className="text-lg font-bold break-words">
            {t("detail.module", { number: i + 1, title: module.title })}
          </h2>
          <ul className="mt-2">
            {module.steps.map((step) => (
              <StepRow key={step.id} step={step} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function StepRow({ step }: { step: Step }) {
  const t = useTranslations("Admin.onlineStudents.detail");
  const quiz = step.kind === "quiz";
  const started = quiz ? Boolean(step.attempts) : Boolean(step.watchedPercent);
  const Icon = step.done ? CheckCircle2Icon : started ? CircleDashedIcon : CircleIcon;
  const status = !quiz
    ? step.done
      ? t("lesson.done")
      : started
        ? t("lesson.watched", { percent: step.watchedPercent ?? 0 })
        : t("lesson.notStarted")
    : started
      ? t(step.done ? "quiz.passed" : "quiz.notPassed", {
          count: step.attempts ?? 0,
          percent: step.bestPercent ?? 0,
        })
      : step.done
        ? t("quiz.passedNoRecord")
        : t("notTried");

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-admin-line py-2.5 text-[13px] first:border-t-0">
      <span className="min-w-0 font-semibold break-words">{step.title}</span>
      <span
        className={cn(
          "inline-flex items-center gap-1.5",
          !started && !step.done && "text-admin-muted",
        )}
      >
        <Icon aria-hidden="true" className={cn("size-4 shrink-0", step.done && "text-[#166534]")} />
        {status}
      </span>
    </li>
  );
}
