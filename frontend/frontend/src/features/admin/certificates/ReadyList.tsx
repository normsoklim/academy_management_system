"use client";

import { useTranslations } from "next-intl";
import type { RefObject } from "react";

import { Button } from "@/components/admin/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import type { CertificateCandidate } from "./api";

/** The most one request may issue (docs/api-contract.md). */
const MAX_ISSUE = 100;

/** People who met the completion rule and have no valid certificate. */
export function ReadyList({
  className,
  candidates,
  canIssue,
  headingRef,
  onIssue,
}: {
  className: string;
  /** Undefined while loading. */
  candidates: CertificateCandidate[] | undefined;
  canIssue: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onIssue: (people: CertificateCandidate[], opener: HTMLElement) => void;
}) {
  const t = useTranslations("Admin.certificates.ready");
  return (
    <section aria-labelledby="ready-title" className={className}>
      <h2
        ref={headingRef}
        id="ready-title"
        tabIndex={-1}
        className="rounded-sm text-lg leading-snug font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
      >
        {t("title")}
      </h2>
      <p className="mt-1.5 text-[13px] leading-[1.6] text-admin-muted">
        {canIssue ? t("text") : t("readOnly")}
      </p>
      {!candidates ? (
        <p role="status" className="mt-3.5 animate-pulse text-[13px] text-admin-muted">
          {t("loading")}
        </p>
      ) : candidates.length === 0 ? (
        <p className="mt-3.5 py-4 text-[13px] text-admin-muted">{t("empty")}</p>
      ) : (
        <>
          {canIssue && candidates.length > 1 ? (
            <Button
              type="button"
              variant="outline"
              className={cn("mt-3.5 h-9 px-3.5 text-[13px]", ADMIN_BTN_OUTLINE)}
              onClick={(e) => onIssue(candidates.slice(0, MAX_ISSUE), e.currentTarget)}
            >
              {candidates.length > MAX_ISSUE
                ? t("issueFirst", { count: MAX_ISSUE })
                : t("issueAll", { count: candidates.length })}
            </Button>
          ) : null}
          <ul className="mt-3.5 flex flex-col gap-2.5">
            {candidates.map((c) => (
              <li
                key={c.reference}
                className="flex items-center justify-between gap-2.5 rounded-[12px] border border-admin-border px-3.5 py-3"
              >
                <div className="min-w-0 text-[13px] leading-tight">
                  <p className="font-semibold break-words">{c.name}</p>
                  <p className="mt-0.5 text-[11px] leading-tight text-admin-muted">
                    <span className="font-mono">{c.studentId}</span>
                    {c.attendanceRate === null
                      ? null
                      : ` · ${t("attendance", { rate: c.attendanceRate })}`}
                  </p>
                  {c.completedAt ? (
                    <p className="mt-1 text-[11px] leading-tight text-admin-muted">
                      {t("online", { code: c.courseCode, date: formatCourseDate(c.completedAt) })}
                    </p>
                  ) : null}
                </div>
                {canIssue ? (
                  <Button
                    type="button"
                    className="h-8 px-3 text-[12px] font-bold"
                    aria-label={t("issueOne", { name: c.name, code: c.courseCode })}
                    onClick={(e) => onIssue([c], e.currentTarget)}
                  >
                    {t("issue")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
