"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { ADMIN_BTN_PRIMARY, DetailRow } from "@/features/admin/components/AdminPage";
import { RegistrationStatusBadge } from "@/features/admin/registrations/RegistrationsScreen";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { getAdminStudent, type AdminStudent, type AdminStudentEnrollment } from "@/lib/api/client";
import { cn } from "@/lib/utils";

/** Selected student beside the list. Give it a `key` per student so the history reloads. */
export function StudentPanel({ student: s }: { student: AdminStudent }) {
  const tStu = useTranslations("Admin.students");
  const tDetail = useTranslations("Admin.students.detail");
  const [history, setHistory] = useState<AdminStudentEnrollment[] | "loading" | "error">("loading");

  useEffect(() => {
    let active = true;
    getAdminStudent(s.studentId).then(
      ({ enrollments }) => {
        if (active) setHistory(enrollments);
      },
      () => {
        if (active) setHistory("error");
      },
    );
    return () => {
      active = false;
    };
  }, [s.studentId]);

  return (
    <>
      <h2 className="text-lg font-bold">{s.name}</h2>
      <p className="mt-0.5 font-mono text-[12px] text-admin-muted">{s.studentId}</p>
      <dl className="mt-4 border-b border-admin-line">
        <DetailRow label={tStu("csv.email")}>{s.email}</DetailRow>
        <DetailRow label={tStu("csv.phone")}>{s.phone}</DetailRow>
        <DetailRow label={tStu("csv.position")}>{s.position || tDetail("none")}</DetailRow>
        <DetailRow label={tStu("columns.organization")}>
          {s.organization || tDetail("none")}
        </DetailRow>
      </dl>

      <h3 className="mt-4 text-sm font-bold">{tStu("panel.history")}</h3>
      {history === "loading" ? (
        <div
          role="status"
          aria-label={tDetail("loading")}
          className="mt-2.5 h-14 animate-pulse rounded-md bg-admin-line"
        />
      ) : history === "error" ? (
        <p role="alert" className="mt-2.5 text-[12px] text-destructive">
          {tStu("panel.historyError")}
        </p>
      ) : (
        <ul className="mt-2.5 flex flex-col gap-2">
          {history.map((e) => (
            <li
              key={e.reference}
              className="flex items-center justify-between gap-2.5 rounded-md bg-admin-soft px-3 py-2.5 text-[12px]"
            >
              <span className="min-w-0 font-mono">
                <span className={cn("block font-bold", CATEGORY_STYLE[e.category].text)}>
                  {e.courseCode}
                </span>
                <NextLink
                  href={`/admin/registrations/${encodeURIComponent(e.reference)}`}
                  className="mt-0.5 block text-admin-muted hover:underline"
                >
                  {e.reference}
                </NextLink>
              </span>
              <RegistrationStatusBadge status={e.status} />
            </li>
          ))}
        </ul>
      )}

      <Button asChild className={cn("mt-4 w-full", ADMIN_BTN_PRIMARY)}>
        <NextLink href={`/admin/students/${encodeURIComponent(s.studentId)}`}>
          {tStu("panel.open")}
        </NextLink>
      </Button>
    </>
  );
}
