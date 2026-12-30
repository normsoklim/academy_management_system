"use client";

import { AlertTriangleIcon, ArrowLeftIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  DetailRow,
} from "../components/AdminPage";
import { getGroup, type GroupDetailData } from "./api";
import { GroupActions, type Outcome } from "./GroupActions";
import { GroupStatusBadge } from "./GroupStatusBadge";

type State =
  { status: "loading" | "error" | "notFound" } | { status: "ready"; data: GroupDetailData };

export function GroupDetail({ id }: { id: string }) {
  const tAdmin = useTranslations("Admin");
  const t = useTranslations("Admin.groups");
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let active = true;
    getGroup(id).then(
      (data) => {
        if (active) setState({ status: "ready", data });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) {
          setState({ status: errorStatus(e) === 404 ? "notFound" : "error" });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function handleDone(result: Outcome) {
    // Stale after any result (seats, warnings, status), so read it again.
    const next = await getGroup(id).then(
      (data): State => ({ status: "ready", data }),
      (e): State => ({ status: errorStatus(e) === 404 ? "notFound" : "error" }),
    );
    flushSync(() => {
      setState(next);
      setOutcome(result);
    });
  }

  const header = (
    <>
      <NextLink
        href="/admin/promotions/groups"
        className="inline-flex w-fit items-center gap-1.5 rounded-sm text-[13px] font-bold text-admin-muted outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/20"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        {t("detail.back")}
      </NextLink>
      <AdminPageHeader title={tAdmin("sectionTabs.groups")} subtitle={id} />
    </>
  );

  const success = outcome === "rejected";
  const Icon = success ? CheckCircle2Icon : AlertTriangleIcon;
  // Shown in every branch: the action's result must survive a failed reload.
  const notice = outcome ? (
    <p
      ref={noticeRef}
      tabIndex={-1}
      role={success ? "status" : "alert"}
      className={cn(
        "flex scroll-mt-20 items-start gap-2 rounded-md px-4 py-3 text-sm font-semibold break-words outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25",
        success
          ? "bg-status-open-soft text-status-open"
          : "border border-destructive bg-destructive/10 text-destructive",
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{t(`outcome.${outcome}`)}</span>
    </p>
  ) : null;

  if (state.status !== "ready") {
    return (
      <section className="flex flex-col gap-5">
        {header}
        {notice}
        {state.status === "loading" ? (
          <p role="status" className={cn(ADMIN_PANEL, "p-6 text-sm text-admin-muted")}>
            {t("detail.loading")}
          </p>
        ) : (
          <div role="alert" className={cn(ADMIN_PANEL, "p-6")}>
            <h2 className="text-lg font-bold">
              {t(state.status === "notFound" ? "detail.notFound" : "loadErrorTitle")}
            </h2>
            {state.status === "error" ? (
              <Button
                type="button"
                variant="outline"
                className={cn("mt-4", ADMIN_BTN_OUTLINE)}
                onClick={() => {
                  setState({ status: "loading" });
                  setAttempt((n) => n + 1);
                }}
              >
                <RefreshCwIcon aria-hidden="true" />
                {t("retry")}
              </Button>
            ) : null}
          </div>
        )}
      </section>
    );
  }

  const { groupRegistration: group, attendees, quote, seatsLeft, paymentId } = state.data;
  const open = group.status === "quote_requested";
  const enrolled = open ? attendees.filter((a) => a.alreadyEnrolled).length : 0;

  return (
    <section className="flex flex-col gap-5">
      {header}
      {notice}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-4">
          <div className={cn(ADMIN_PANEL, "p-5")}>
            <h2 className="text-lg font-bold">
              {t("detail.attendees", { count: group.attendeeCount })}
            </h2>
            {enrolled > 0 ? (
              <p className="mt-2 rounded-md bg-admin-warn-bg px-3 py-2 text-[13px] font-semibold text-admin-warn-text">
                {t("detail.enrolledWarning", { count: enrolled })}
              </p>
            ) : null}
            {attendees.length === 0 ? (
              <p className="mt-3 text-sm text-admin-muted">{t("detail.noAttendees")}</p>
            ) : (
              <ul className="mt-3">
                {attendees.map((a) => (
                  <li
                    key={a.email}
                    className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 border-t border-admin-line py-3 text-[13px]"
                  >
                    <div className="min-w-0 break-words">
                      <p className="font-semibold">{a.name}</p>
                      <p className="text-admin-muted">
                        {a.email} · {a.phone}
                      </p>
                      <p className="text-admin-muted">
                        {[a.position, a.organization].filter(Boolean).join(", ")}
                      </p>
                    </div>
                    {a.reference ? (
                      <span className="font-mono font-bold">{a.reference}</span>
                    ) : null}
                    {open && a.alreadyEnrolled ? (
                      <span className="rounded-full bg-admin-warn-bg px-2.5 py-1 text-[11px] font-bold text-admin-warn-text">
                        {t("detail.alreadyEnrolled")}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className={cn(ADMIN_PANEL, "p-5")}>
            <h2 className="text-lg font-bold">{t("quote.title")}</h2>
            {quote ? (
              <dl className="mt-3">
                {quote.lines.map((line, i) => (
                  <DetailRow
                    key={i}
                    label={`${line.quantity} × ${formatCents(line.unitPriceCents)}`}
                  >
                    {line.title}
                  </DetailRow>
                ))}
                <DetailRow label={t("quote.subtotal")}>
                  {formatCents(quote.subtotalCents)}
                </DetailRow>
                {quote.discounts
                  .filter((d) => d.applied)
                  .map((d, i) => (
                    <DetailRow key={i} label={t("quote.discount")}>
                      {d.name}{" "}
                      <span className="whitespace-nowrap">-{formatCents(d.amountCents)}</span>
                    </DetailRow>
                  ))}
                <DetailRow label={t("columns.total")} strong>
                  {formatCents(quote.totalCents)}
                </DetailRow>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-admin-muted">
                {t(group.status === "quote_requested" ? "quote.none" : "quote.noPriceSet")}
              </p>
            )}
          </div>
        </div>
        <div className={cn(ADMIN_PANEL, "p-5")}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">{t("panel.title")}</h2>
            <GroupStatusBadge status={group.status} />
          </div>
          <dl className="mt-3.5 mb-4 border-b border-admin-line">
            <DetailRow label={t("columns.organizer")} strong>
              {group.organizer.name}
            </DetailRow>
            <DetailRow label={t("fields.organization")}>
              {group.organizer.organization || "—"}
            </DetailRow>
            <DetailRow label={t("fields.email")}>{group.organizer.email}</DetailRow>
            <DetailRow label={t("fields.phone")}>{group.organizer.phone}</DetailRow>
            <DetailRow label={t("columns.course")}>{group.courseTitle}</DetailRow>
            <DetailRow label={t("fields.batch")} strong>
              <span className="font-mono">{group.courseCode}</span>
            </DetailRow>
            <DetailRow label={t("fields.startsAt")}>{formatCourseDate(group.startsAt)}</DetailRow>
            <DetailRow label={t("fields.seatsLeft")} strong>
              {seatsLeft}
            </DetailRow>
            <DetailRow label={t("fields.received")}>{formatCourseDate(group.createdAt)}</DetailRow>
            {group.decidedAt ? (
              <DetailRow label={t("fields.decided")}>
                {[formatCourseDate(group.decidedAt), group.decidedBy?.name]
                  .filter(Boolean)
                  .join(" · ")}
              </DetailRow>
            ) : null}
            {group.reason ? <DetailRow label={t("fields.reason")}>{group.reason}</DetailRow> : null}
            {paymentId ? (
              <DetailRow label={t("fields.payment")}>
                <span className="font-mono">{paymentId}</span>
              </DetailRow>
            ) : null}
          </dl>
          <GroupActions group={group} noticeRef={noticeRef} onDone={handleDone} />
        </div>
      </div>
    </section>
  );
}
