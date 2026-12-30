"use client";

import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv } from "@/components/admin/csv";
import { setQuery } from "@/components/admin/query";
import { cambodiaDay } from "@/features/admin/registrations/rules";
import {
  formatCents,
  getFinanceReport,
  PAYMENT_METHODS,
  type AdminPayment,
  type AdminPaymentDetail,
} from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  ViewSwitch,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import { controlClass } from "../courses/CourseParts";
import { getPayments, getQueue } from "./api";
import {
  inQueue,
  LIST_STATUSES,
  matchesPaymentFilters,
  parsePaymentFilters,
  type PaymentFilters,
} from "./filters";
import { DoneNotice, LoadError } from "./notes";
import {
  CourseCode,
  formatDay,
  formatTime,
  formatWhen,
  PaymentStatusBadge,
  ProofButton,
} from "./parts";
import { PaymentActions, type ActionProps, type DoneKind } from "./PaymentActions";
import { useLoad } from "./useLoad";

const PAGE_SIZE = 10;
/** About as tall as a full page of payments, so the two cards line up. */
const QUEUE_SIZE = 3;
/** Course money (single and group) and membership money are listed apart. */
const LISTS = ["courses", "memberships"] as const;
type ListKey = (typeof LISTS)[number];
const listOf = (p: AdminPayment): ListKey => (p.type === "membership" ? "memberships" : "courses");
const CARD = cn(ADMIN_PANEL, "min-w-0 rounded-[20px] px-4 py-[22px] md:px-6");
const CONTROL = cn(controlClass, "h-9 w-full rounded-[10px] bg-white px-3 text-[13px] sm:w-auto");
const paymentHref = (id: string) => `/admin/payments/${encodeURIComponent(id)}`;
/** Stat cards read "$40", not "$40.00". */
const shortMoney = (cents: number) => formatCents(cents).replace(/\.00$/, "");

function thisMonth() {
  const to = cambodiaDay(new Date().toISOString());
  return { from: `${to.slice(0, 8)}01`, to };
}

export function PaymentsScreen() {
  const t = useTranslations("Admin");
  const tPay = useTranslations("Admin.payments");
  const params = useSearchParams();
  // The Memberships screen links with it too.
  const shown: ListKey = params.get("type") === "membership" ? "memberships" : "courses";
  // The API searches, as it also matches numbers the rows do not carry. Waits for typing to pause.
  const typed = (params.get("q") ?? "").trim();
  const [q, setQ] = useState(typed);
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const list = useLoad(q, () => getPayments({ q }));
  const queue = useLoad("queue", getQueue);
  const report = useLoad("report", () => getFinanceReport(thisMonth()));
  const [done, setDone] = useState<{ id: string; kind: DoneKind } | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  const filters = parsePaymentFilters(params);
  const filtered = Object.values(filters).some(Boolean);

  // What is waiting sits in the queue only. A search narrows both cards to its matches; the filters
  // narrow the list only, so they never hide a payment that waits for Finance.
  const listed = list.data?.filter((p) => !inQueue(p));
  const rows = listed?.filter((p) => matchesPaymentFilters(p, filters));
  const mine = rows?.filter((p) => listOf(p) === shown);
  const matches = list.data?.filter(inQueue);
  const shownQueue = q
    ? { ...list, data: matches && { items: matches, total: matches.length } }
    : queue;

  function refresh() {
    list.refresh();
    queue.refresh();
    report.refresh();
  }

  const actionProps = {
    noticeRef,
    onStale: refresh,
    onDone: (payment: AdminPaymentDetail, kind: DoneKind) => {
      queue.set(({ items, total }) => ({
        items: items.filter((p) => p.id !== payment.id),
        total: total - 1,
      }));
      list.set((payments) => payments.filter((p) => p.id !== payment.id));
      setDone({ id: payment.id, kind });
      refresh();
    },
  };

  const checkedBy = (p: AdminPayment) => {
    if (p.checkedBy === "bakong") return tPay("checkedBy.bakong");
    if (!p.checkedBy || !p.checkedAt) return "—";
    return `${tPay("checkedBy.finance")} · ${formatDay(p.checkedAt)}`;
  };

  function exportCsv() {
    const headers = [
      "id",
      "reference",
      "type",
      "course",
      "payerName",
      "payerEmail",
      "method",
      "status",
      "amount",
      "refunded",
      "created",
      "paid",
      "checkedBy",
    ] as const;
    downloadCsv(
      `${shown === "courses" ? "course" : "membership"}-payments.csv`,
      buildCsv(
        headers.map((key) => tPay(`csv.${key}`)),
        (mine ?? []).map((p) => [
          p.id,
          p.reference,
          tPay(`type.${p.type}`),
          p.courseCode,
          p.payerName,
          p.payerEmail,
          tPay(`method.${p.method}`),
          tPay(`status.${p.status}`),
          (p.amountCents / 100).toFixed(2),
          (p.refundedCents / 100).toFixed(2),
          formatWhen(p.createdAt),
          p.paidAt ? formatWhen(p.paidAt) : "",
          checkedBy(p),
        ]),
      ),
    );
  }

  const summary = report.data?.summary;
  const methods = report.data?.byMethod ?? [];
  const gross = methods.reduce((sum, m) => sum + m.grossCents, 0);
  const share = (method: AdminPayment["method"]) =>
    Math.round(((methods.find((m) => m.method === method)?.grossCents ?? 0) / gross) * 100);

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.payments")}
        subtitle={tPay("subtitle")}
        actions={
          <SearchBox
            value={typed}
            onSearch={(q) => setQuery({ q })}
            label={tPay("searchLabel")}
            placeholder={tPay("searchPlaceholder")}
          />
        }
      />
      <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 max-sm:[&>div]:px-4 max-sm:[&>div>p:nth-child(2)]:text-[22px]">
        <AdminStatCard
          label={tPay("stats.toVerify")}
          value={queue.data ? queue.data.total : "—"}
          hint={tPay("stats.toVerifyHint")}
          tone="warn"
        />
        <AdminStatCard
          label={tPay("stats.verified")}
          value={summary ? shortMoney(summary.grossCents) : "—"}
          hint={summary ? tPay("stats.verifiedHint", { count: summary.paidCount }) : undefined}
        />
        <AdminStatCard
          label={tPay("stats.refunded")}
          value={summary ? shortMoney(summary.refundedCents) : "—"}
          hint={summary ? tPay("stats.refundedHint", { count: summary.refundCount }) : undefined}
        />
        <AdminStatCard
          label={tPay("stats.byMethod")}
          value={gross ? `${tPay("method.khqr")} ${share("khqr")}%` : "—"}
          hint={[
            ...(gross ? [`${tPay("method.bank_transfer")} ${share("bank_transfer")}%`] : []),
            tPay("stats.noCard"),
          ].join(" · ")}
        />
      </div>
      {report.error !== undefined ? <LoadError onRetry={report.retry} /> : null}
      <p className="rounded-[14px] bg-[#eef2ff] px-[18px] py-3.5 text-[13px] leading-relaxed text-[#3730a3]">
        {tPay("rule")}
      </p>
      <DoneNotice done={done} noticeRef={noticeRef} />
      <div className="grid gap-5 has-[#queue-more[aria-expanded=true]]:items-start xl:grid-cols-[minmax(0,409fr)_minmax(0,696fr)]">
        <Queue
          queue={shownQueue}
          emptyText={tPay(q ? "queue.noMatch" : "queue.empty")}
          actionProps={actionProps}
        />
        <section aria-label={tPay(`lists.${shown}`)} className={cn(CARD, "flex flex-col")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ViewSwitch
              label={tPay("lists.legend")}
              value={shown}
              options={LISTS.map((key) => ({
                key,
                label: tPay(`lists.${key}`),
                count: rows?.filter((p) => listOf(p) === key).length,
              }))}
              onChange={(key) =>
                setQuery({ type: key === "memberships" ? "membership" : "", course: "" })
              }
            />
            <Button
              type="button"
              variant="outline"
              className={cn("h-9 text-[13px]", ADMIN_BTN_OUTLINE)}
              disabled={!mine?.length}
              onClick={exportCsv}
            >
              {tPay("export")}
            </Button>
          </div>
          <Filters list={shown} filters={filters} payments={listed ?? []} active={filtered} />
          {list.error !== undefined ? (
            <div className="mt-3">
              <LoadError onRetry={list.retry} />
            </div>
          ) : !mine ? (
            <p role="status" className="mt-3 animate-pulse text-sm text-admin-muted">
              {tPay("loading")}
            </p>
          ) : mine.length === 0 ? (
            <p className="mt-3 text-sm text-admin-muted">
              {q || filtered ? tPay("emptyFiltered") : tPay("empty")}
            </p>
          ) : (
            <PaymentTable
              list={shown}
              rows={mine}
              page={Number(params.get("page")) || 1}
              checkedBy={checkedBy}
            />
          )}
        </section>
      </div>
    </section>
  );
}

function Filters({
  list,
  filters,
  payments,
  active,
}: {
  list: ListKey;
  filters: PaymentFilters;
  payments: AdminPayment[];
  active: boolean;
}) {
  const t = useTranslations("Admin.payments");
  // A saved link can name a course without payments; keep it, so the select shows what is applied.
  const courses = [
    ...new Set([filters.course, ...payments.map((p) => p.courseCode ?? "")].filter(Boolean)),
  ].sort();
  return (
    <fieldset className="mt-3 flex flex-wrap items-center gap-2">
      <legend className="sr-only">{t("filters.legend")}</legend>
      <select
        aria-label={t("filters.status")}
        className={CONTROL}
        value={filters.status}
        onChange={(e) => setQuery({ status: e.target.value })}
      >
        <option value="">{t("filters.allStatuses")}</option>
        {LIST_STATUSES.map((status) => (
          <option key={status} value={status}>
            {t(`status.${status}`)}
          </option>
        ))}
      </select>
      <select
        aria-label={t("filters.method")}
        className={CONTROL}
        value={filters.method}
        onChange={(e) => setQuery({ method: e.target.value })}
      >
        <option value="">{t("filters.allMethods")}</option>
        {PAYMENT_METHODS.map((method) => (
          <option key={method} value={method}>
            {t(`method.${method}`)}
          </option>
        ))}
      </select>
      {list === "courses" ? (
        <select
          aria-label={t("filters.course")}
          className={CONTROL}
          value={filters.course}
          onChange={(e) => setQuery({ course: e.target.value })}
        >
          <option value="">{t("filters.allCourses")}</option>
          {courses.map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>
      ) : null}
      {(["from", "to"] as const).map((key) => (
        <label
          key={key}
          className="flex w-full items-center gap-2 text-[12px] font-semibold text-admin-muted sm:w-auto"
        >
          <span className="w-9 sm:w-auto">{t(`filters.${key}`)}</span>
          <input
            type="date"
            className={CONTROL}
            value={filters[key]}
            max={key === "from" ? filters.to || undefined : undefined}
            min={key === "to" ? filters.from || undefined : undefined}
            onChange={(e) => setQuery({ [key]: e.target.value })}
          />
        </label>
      ))}
      <Button
        type="button"
        variant="outline"
        className={cn("h-9 text-[13px]", ADMIN_BTN_OUTLINE)}
        disabled={!active}
        onClick={() => setQuery({ status: "", method: "", course: "", from: "", to: "" })}
      >
        {t("filters.clear")}
      </Button>
    </fieldset>
  );
}

function PaymentTable({
  list,
  rows,
  page: asked,
  checkedBy,
}: {
  list: ListKey;
  rows: AdminPayment[];
  page: number;
  checkedBy: (p: AdminPayment) => string;
}) {
  const t = useTranslations("Admin.payments");
  const pageCount = Math.ceil(rows.length / PAGE_SIZE);
  const page = Math.min(Math.max(1, Math.trunc(asked)), pageCount);
  const cell = "border-b border-[#f1efea] px-2 py-3 align-middle";
  return (
    <>
      {/* Focusable so the keyboard can scroll the table on narrow screens. */}
      <div
        role="region"
        aria-label={t(`lists.${list}`)}
        tabIndex={0}
        className="mt-3 overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
      >
        <table className="w-full min-w-[540px] border-collapse text-[13px]">
          <caption className="sr-only">{t(`lists.${list}`)}</caption>
          <thead>
            <tr className="text-[11px] tracking-[0.8px] text-admin-muted uppercase">
              {(["registration", "method", "amount", "status", "checkedBy"] as const).map((key) => (
                <th
                  key={key}
                  scope="col"
                  className={cn(
                    "border-b border-admin-border px-2 py-2.5 text-left font-bold",
                    key === "amount" && "text-right",
                  )}
                >
                  {t(
                    key === "registration" && list === "memberships"
                      ? "columns.membership"
                      : `columns.${key}`,
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => (
              <tr key={p.id}>
                <td className={cn(cell, "leading-[1.3]")}>
                  <NextLink
                    href={paymentHref(p.id)}
                    className="rounded-sm font-mono font-bold whitespace-nowrap outline-none hover:underline focus-visible:ring-3 focus-visible:ring-admin-ink/20"
                  >
                    {p.reference}
                    <span className="sr-only"> {p.id}</span>
                  </NextLink>
                  <span className="mt-0.5 block text-[11px] text-admin-muted">
                    {p.payerName}
                    {p.courseCode ? " · " : null}
                    <CourseCode code={p.courseCode} />
                  </span>
                </td>
                <td className={cn(cell, "text-[#4c4944]")}>{t(`method.${p.method}`)}</td>
                <td className={cn(cell, "text-right font-semibold tabular-nums")}>
                  {formatCents(p.amountCents)}
                </td>
                <td className={cell}>
                  <PaymentStatusBadge status={p.status} />
                  {p.refundDue ? (
                    <span className="mt-1 block text-[11px] font-bold text-destructive">
                      {t("refundDue")}
                    </span>
                  ) : null}
                </td>
                <td className={cn(cell, "whitespace-nowrap text-admin-muted")}>{checkedBy(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <nav
          aria-label={`${t(`lists.${list}`)}, ${t("pages.label")}`}
          className="mt-auto flex items-center justify-end gap-2 pt-3 text-[12px] text-admin-muted"
        >
          {([-1, 1] as const).map((step) => (
            <Button
              key={step}
              type="button"
              variant="outline"
              className={cn("h-9 text-[13px]", ADMIN_BTN_OUTLINE, step === 1 && "order-last")}
              disabled={page + step < 1 || page + step > pageCount}
              onClick={() => setQuery({ page: page + step > 1 ? String(page + step) : "" })}
            >
              {t(step === 1 ? "pages.next" : "pages.previous")}
            </Button>
          ))}
          <span>{t("pages.of", { page, count: pageCount })}</span>
        </nav>
      ) : null}
    </>
  );
}

function Queue({
  queue,
  emptyText,
  actionProps,
}: {
  queue: Pick<
    ReturnType<typeof useLoad<Awaited<ReturnType<typeof getQueue>>>>,
    "data" | "error" | "retry"
  >;
  emptyText: string;
  actionProps: Omit<ActionProps, "payment">;
}) {
  const t = useTranslations("Admin.payments");
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const items = queue.data?.items ?? [];
  const today = cambodiaDay(new Date().toISOString());
  const yesterday = cambodiaDay(new Date(Date.parse(`${today}T00:00:00+07:00`) - 1).toISOString());
  const when = (iso: string) => {
    const day = cambodiaDay(iso);
    const name = day === today ? t("queue.today") : day === yesterday ? t("queue.yesterday") : null;
    return name ? `${name} ${formatTime(iso)}` : `${formatDay(iso)}, ${formatTime(iso)}`;
  };
  const tile =
    "flex h-[110px] w-[84px] items-center justify-center rounded-[10px] bg-[#f1efea] text-center text-[11px] text-admin-muted";

  return (
    <section aria-labelledby="payment-queue" className={cn(CARD, "flex flex-col")}>
      <h2 id="payment-queue" className="text-lg font-bold">
        {t("queue.title")}
      </h2>
      {queue.error !== undefined ? (
        <div className="mt-3">
          <LoadError onRetry={queue.retry} />
        </div>
      ) : !queue.data ? (
        <p role="status" className="mt-3 animate-pulse text-sm text-admin-muted">
          {t("loading")}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-sm text-admin-muted">{emptyText}</p>
      ) : (
        <ul ref={listRef} className="mt-3.5 grid gap-3.5 md:grid-cols-2 xl:grid-cols-1">
          {(expanded ? items : items.slice(0, QUEUE_SIZE)).map((p) => (
            <li
              key={p.id}
              className="flex min-w-0 flex-col rounded-2xl border border-admin-border p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <NextLink
                  href={paymentHref(p.id)}
                  className="rounded-sm font-mono text-[13px] font-bold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-admin-ink/20"
                >
                  {p.reference}
                  <span className="sr-only"> {p.id}</span>
                </NextLink>
                <PaymentStatusBadge status={p.status} />
              </div>
              <div className="mt-3 flex gap-3.5">
                <div className="shrink-0">
                  {p.hasProof ? (
                    <ProofButton paymentId={p.id} className={cn(tile, "hover:text-admin-ink")}>
                      {t("queue.proofImage")}
                    </ProofButton>
                  ) : (
                    <span className={tile}>{t("noProof")}</span>
                  )}
                </div>
                <div className="min-w-0 text-[13px] leading-[1.7]">
                  <p className="font-semibold">{p.payerName}</p>
                  <p>
                    <CourseCode code={p.courseCode} />
                  </p>
                  <p className="text-[#4c4944]">
                    {t(`method.${p.method}`)} · {when(p.createdAt)}
                  </p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums">
                    {formatCents(p.amountCents)}
                  </p>
                  {p.receivedCents !== null && p.receivedCents !== p.amountCents ? (
                    <p className="font-semibold text-admin-warn-text">
                      {t("queue.received", { amount: formatCents(p.receivedCents) })}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="mt-auto flex gap-2 pt-3.5 empty:hidden [&>button]:h-9 [&>button]:flex-1 [&>button]:text-[13px]">
                <PaymentActions payment={p} {...actionProps} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {items.length > QUEUE_SIZE ? (
        <div className="mt-auto pt-3.5">
          <Button
            type="button"
            variant="outline"
            id="queue-more"
            aria-expanded={expanded}
            className={cn("h-9 w-full text-[13px]", ADMIN_BTN_OUTLINE)}
            onClick={() => {
              flushSync(() => setExpanded(!expanded));
              // The new payments sit above the button, so the keyboard goes to the first of them.
              if (!expanded) listRef.current?.children[QUEUE_SIZE]?.querySelector("a")?.focus();
            }}
          >
            {expanded
              ? t("queue.showLess")
              : t("queue.showMore", { count: items.length - QUEUE_SIZE })}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
