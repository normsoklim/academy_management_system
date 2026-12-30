"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useLeaveGuard } from "../components/useLeaveGuard";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { controlClass } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_PANEL } from "../components/AdminPage";
import { getAssessments, saveAssessments, type Assessments, type MarkableBatch } from "./api";
import { resultsFormSchema, type ResultsFormValues } from "./schema";
import { LoadError, refused, resultDrafts, useLoad } from "./shared";

export function ResultsSection({ batch }: { batch: MarkableBatch }) {
  const tp = useTranslations("Admin.trainerPortal");
  const { data, error, retry, setData } = useLoad(batch.id, () => getAssessments(batch.id));
  return (
    <div className={cn(ADMIN_PANEL, "p-4 sm:p-5")}>
      <h2 className="text-lg font-bold">{tp("results.title")}</h2>
      {error !== undefined ? (
        <div className="mt-3">
          <LoadError message={tp("results.loadError")} onRetry={retry} />
        </div>
      ) : !data ? (
        <p role="status" className="mt-2 text-sm text-admin-muted">
          {tp("loading")}
        </p>
      ) : data.rows.length === 0 ? (
        <p className="mt-2 text-sm text-admin-muted">{tp("roster.empty")}</p>
      ) : (
        <ResultsForm batch={batch} data={data} onSaved={setData} />
      )}
    </div>
  );
}

const toValues = (data: Assessments, kind: "pass_fail" | "score"): ResultsFormValues => ({
  results: data.rows.map(({ reference, result }) => ({
    reference,
    had: result !== null,
    value: !result
      ? ""
      : kind === "score"
        ? String(result.score ?? "")
        : result.passed
          ? "pass"
          : "fail",
  })),
});

function ResultsForm({
  batch,
  data,
  onSaved,
}: {
  batch: MarkableBatch;
  data: Assessments;
  onSaved: (data: Assessments) => void;
}) {
  const tp = useTranslations("Admin.trainerPortal");
  const kind = data.completionRules.assessment === "score" ? "score" : "pass_fail";
  const open = batch.status === "running" || batch.status === "completed";
  const [failure, setFailure] = useState<
    "rosterChanged" | "invalidStatus" | "forbidden" | "generic" | null
  >(null);
  const [saved, setSaved] = useState(false);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting, defaultValues },
  } = useForm<ResultsFormValues>({
    resolver: zodResolver(resultsFormSchema(kind)),
    defaultValues: toValues(data, kind),
  });
  useLeaveGuard(isDirty, tp("leave"));

  // Puts back what was typed before the person pressed Back.
  useEffect(() => {
    const draft = resultDrafts.get(batch.id);
    data.rows.forEach(({ reference }, i) => {
      const value = draft?.[reference];
      if (value !== undefined) setValue(`results.${i}.value`, value, { shouldDirty: true });
    });
    // Once per mount: later data comes from a save, which clears the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (saved) noticeRef.current?.focus();
  }, [saved]);

  async function onSubmit(values: ResultsFormValues) {
    setFailure(null);
    setSaved(false);
    const results = values.results
      .filter((r, i) => r.value !== "" && r.value !== defaultValues?.results?.[i]?.value)
      .map(({ reference, value }) =>
        kind === "score"
          ? { reference, score: Number(value) }
          : { reference, passed: value === "pass" },
      );
    if (!results.length) return;
    try {
      const next = await saveAssessments(batch.id, { results });
      resultDrafts.delete(batch.id);
      reset(toValues(next, kind));
      onSaved(next);
      setSaved(true);
    } catch (e) {
      if (errorStatus(e) === 401) return;
      if (refused(e, "results")) {
        const next = await getAssessments(batch.id).catch(() => null);
        const listed = (ref: string) => next?.rows.some((r) => r.reference === ref);
        if (next && results.some((r) => !listed(r.reference))) {
          reset(toValues(next, kind));
          // By reference, because the rows have moved up.
          next.rows.forEach(({ reference }, i) => {
            if (!results.some((r) => r.reference === reference)) return;
            const typed = values.results.find((r) => r.reference === reference)!.value;
            setValue(`results.${i}.value`, typed, { shouldDirty: true });
          });
          onSaved(next);
          setFailure("rosterChanged");
          return;
        }
      }
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : null;
      setFailure(
        code === "invalid_status"
          ? "invalidStatus"
          : errorStatus(e) === 403
            ? "forbidden"
            : "generic",
      );
    }
  }

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(onSubmit)(e)}>
      <p className="mt-1 text-[13px] text-admin-muted">
        {kind === "score"
          ? tp("results.passMark", { mark: data.completionRules.passMark ?? 0 })
          : tp("results.passFail")}
      </p>
      {open ? null : (
        <p className="mt-3 rounded-md bg-admin-warn-bg px-4 py-3 text-sm font-semibold text-admin-warn-text">
          {tp("results.errors.invalidStatus")}
        </p>
      )}
      <ul className="mt-2">
        {data.rows.map((row, i) => {
          const id = `result-${row.reference}`;
          const message = errors.results?.[i]?.value?.message;
          const props = {
            id,
            disabled: !open || isSubmitting,
            "aria-invalid": message ? true : undefined,
            "aria-describedby": message ? `${id}-error` : undefined,
            className: cn(controlClass, "h-12 sm:w-40"),
            ...register(`results.${i}.value`, {
              onChange: (event: { target: { value: string } }) => {
                resultDrafts.set(batch.id, {
                  ...resultDrafts.get(batch.id),
                  [row.reference]: event.target.value,
                });
                setSaved(false);
              },
            }),
          };
          return (
            <li
              key={row.reference}
              className="flex flex-col gap-2 border-t border-admin-line py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <label htmlFor={id} className="min-w-0 text-sm font-bold break-words">
                {row.name}
                <span className="block text-[12px] font-normal text-admin-muted">
                  {row.result
                    ? tp(row.result.passed ? "results.passed" : "results.failed")
                    : tp("results.none")}
                </span>
              </label>
              <div>
                {kind === "score" ? (
                  <input {...props} inputMode="numeric" autoComplete="off" />
                ) : (
                  <select {...props}>
                    <option value="">{tp("results.none")}</option>
                    <option value="pass">{tp("results.passed")}</option>
                    <option value="fail">{tp("results.failed")}</option>
                  </select>
                )}
                {message ? (
                  <p id={`${id}-error`} className="mt-1 text-[12px] font-semibold text-destructive">
                    {tp(
                      message === "resultRequired"
                        ? "results.errors.required"
                        : "results.errors.score",
                    )}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {errors.results || failure ? (
        <p
          role="alert"
          className="mt-2 rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          {tp(`results.errors.${failure ?? "form"}`)}
        </p>
      ) : null}
      {saved ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="mt-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          {tp("results.saved")}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-[13px] font-bold text-admin-warn-text">
          {isDirty ? tp("results.unsaved") : ""}
        </p>
        <Button
          type="submit"
          className="h-12 min-w-32 max-sm:w-full"
          disabled={!open || !isDirty || isSubmitting}
        >
          {isSubmitting ? tp("saving") : tp("results.save")}
        </Button>
      </div>
    </form>
  );
}
