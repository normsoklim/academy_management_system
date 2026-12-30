"use client";

import { ArrowDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import type { CourseResults } from "./api";

const region =
  "overflow-x-auto rounded-md outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20";

/** Learners who finished each step, grouped by module, with the same figures as a table. */
export function StepChart({
  modules,
  learners,
  dropStepId,
}: {
  modules: CourseResults["modules"];
  learners: number;
  dropStepId: string | undefined;
}) {
  const t = useTranslations("Admin.onlineResults.chart");
  const max = Math.max(1, learners, ...modules.flatMap((m) => m.steps.map((s) => s.finished)));

  return (
    <figure className="min-w-0">
      <div role="region" aria-label={t("label")} tabIndex={0} className={region}>
        <div aria-hidden="true" className="flex w-max min-w-full items-stretch gap-6 pb-1">
          {modules.map((module, m) => (
            <div key={m} className="flex flex-1 flex-col">
              <div className="flex items-end gap-2 border-b border-admin-control">
                {module.steps.map((step) => {
                  const drop = step.id === dropStepId;
                  return (
                    <div
                      key={step.id}
                      title={t("tooltip", { step: step.title, count: step.finished })}
                      className="flex min-w-7 flex-1 flex-col items-center"
                    >
                      <span className="flex h-52 w-full flex-col items-center justify-end gap-1">
                        {drop ? <ArrowDownIcon className="size-4 text-admin-brand" /> : null}
                        <span
                          className={cn(
                            "text-[13px] tabular-nums",
                            drop ? "font-bold text-admin-brand underline" : "text-admin-muted",
                          )}
                        >
                          {step.finished}
                        </span>
                        <span
                          className={cn(
                            "w-full max-w-10 rounded-t-sm",
                            drop ? "border-2 border-admin-ink bg-[#d8161e]" : "bg-[#a79ae3]",
                          )}
                          style={{ height: `${(step.finished / max) * 80}%` }}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2 text-[11px] font-bold text-admin-muted">
                {module.steps.map((step) => (
                  <span key={step.id} className="min-w-7 flex-1 text-center">
                    {step.kind === "quiz" ? t("quizMark") : "\u00a0"}
                  </span>
                ))}
              </div>
              {/* w-0 + min-w-full: a long title wraps instead of widening its group. */}
              <p className="mt-1 w-0 min-w-full text-center text-[12px] break-words text-admin-muted">
                {module.title}
              </p>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 text-[12px] text-admin-muted">
        {t(dropStepId ? "captionDrop" : "caption")}
      </figcaption>
      <details className="mt-2">
        <summary className="flex min-h-11 w-fit cursor-pointer items-center rounded-md text-[13px] font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20">
          {t("showTable")}
        </summary>
        <div
          role="region"
          aria-label={t("tableLabel")}
          tabIndex={0}
          className={cn("relative", region)}
        >
          <table className="w-full min-w-[480px] border-collapse text-left text-[13px]">
            <caption className="sr-only">{t("tableLabel")}</caption>
            <thead>
              <tr className="border-b border-admin-border text-admin-muted [&>th]:px-2 [&>th]:py-2">
                <th scope="col">{t("module")}</th>
                <th scope="col">{t("step")}</th>
                <th scope="col">{t("finished")}</th>
              </tr>
            </thead>
            <tbody>
              {modules.flatMap((module, m) =>
                module.steps.map((step) => (
                  <tr key={step.id} className="border-b border-admin-line [&>*]:px-2 [&>*]:py-2">
                    <td className="text-admin-muted">
                      {t("moduleNumber", { number: m + 1, title: module.title })}
                    </td>
                    <th scope="row" className="font-semibold">
                      {step.kind === "quiz" ? t("quizStep", { title: step.title }) : step.title}
                      {step.id === dropStepId ? (
                        <span className="ml-2 text-admin-brand">{t("biggestDrop")}</span>
                      ) : null}
                    </th>
                    <td className="tabular-nums">{step.finished}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
