"use client";

import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RefreshCwIcon,
} from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminCourses, getAdminEvents, getAdminTrainers } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  DetailRow,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import { useDeleted } from "../components/deletedNotice";
import type { CourseCategory } from "../courses/code";
import {
  buildItems,
  dayKey,
  formatDay,
  formatTime,
  formatTimeRange,
  isReady,
  isUpcoming,
  monthCells,
  shiftMonth,
  type CalendarItem,
  type CalendarStatus,
} from "./calendar";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; items: CalendarItem[] };

const CATEGORY_CLASS: Record<CourseCategory, { text: string; soft: string; border: string }> = {
  AI: { text: "text-cat-ai", soft: "bg-cat-ai-soft border-cat-ai-soft", border: "border-cat-ai" },
  LAW: {
    text: "text-cat-law",
    soft: "bg-cat-law-soft border-cat-law-soft",
    border: "border-cat-law",
  },
  TAX: {
    text: "text-cat-tax",
    soft: "bg-cat-tax-soft border-cat-tax-soft",
    border: "border-cat-tax",
  },
  HR: { text: "text-cat-hr", soft: "bg-cat-hr-soft border-cat-hr-soft", border: "border-cat-hr" },
  IT: { text: "text-cat-it", soft: "bg-cat-it-soft border-cat-it-soft", border: "border-cat-it" },
  BUS: {
    text: "text-cat-bus",
    soft: "bg-cat-bus-soft border-cat-bus-soft",
    border: "border-cat-bus",
  },
};

const STATUS_CLASS: Record<CalendarStatus, string> = {
  open: "bg-[#e7f6ec] text-[#166534]",
  draft: "bg-admin-line text-[#4c4944]",
  completed: "bg-admin-ink text-white",
};

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const CARD = "rounded-[20px] border border-admin-border bg-white px-4 py-5 sm:px-6 sm:py-[22px]";
const FOCUS = "outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/30";
const monthTitle = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// T5.8a: event schedule. Events come from GET /api/admin/events; live webinars are courses.
export function EventsScreen() {
  const t = useTranslations("Admin");
  const tEvents = useTranslations("Admin.events");
  const params = useSearchParams();
  const view = params.get("view") === "list" ? "list" : "calendar";
  const search = params.get("q") ?? "";
  const typeFilter = params.get("type") ?? "";
  const monthParam = params.get("month") ?? "";
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const deleted = useDeleted("events");
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getAdminEvents(), getAdminCourses(), getAdminTrainers()]).then(
      ([{ events }, { courses }, { trainers }]) => {
        if (active) setState({ status: "ready", items: buildItems(events, courses, trainers) });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (active && errorStatus(e) !== 401) setState({ status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const ready = state.status === "ready";
  const items = useMemo(() => (state.status === "ready" ? state.items : []), [state]);
  const upcoming = items.filter((item) => isUpcoming(item));
  const past = items.filter((item) => !isUpcoming(item));
  const next = upcoming[0];
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam);
  const month = validMonth ? monthParam : dayKey(next?.startsAt ?? new Date()).slice(0, 7);
  // Without ?month= the month to show is unknown until the data is in.
  const monthKnown = ready || validMonth;
  const isInMonth = (item: CalendarItem, m = month) => dayKey(item.startsAt).startsWith(m);
  const inMonth = items.filter((item) => isInMonth(item));

  const typeOf = (item: CalendarItem) => item.type ?? tEvents("webinarType");
  const needle = search.trim().toLowerCase();
  const matches = (item: CalendarItem, q = needle) =>
    [item.title, item.code, item.speaker ?? "", item.place].join(" ").toLowerCase().includes(q);

  // The detail card only ever shows an event that is on screen.
  const rows = items.filter((i) => (!typeFilter || typeOf(i) === typeFilter) && matches(i));
  const cells = monthCells(month);
  const visible =
    view === "list" ? rows : items.filter((i) => cells.includes(dayKey(i.startsAt)) && matches(i));
  const fallback = view === "list" ? visible : visible.filter((i) => isInMonth(i));
  const selected =
    visible.find((item) => item.code === picked) ??
    fallback.find((item) => isUpcoming(item)) ??
    (view === "list" ? fallback.at(-1) : fallback[0]);
  const emptyKey = items.length === 0 ? "empty" : needle ? "noMatch" : "emptyMonth";

  function onSearch(q: string) {
    const term = q.trim().toLowerCase();
    const found = term ? items.filter((item) => matches(item, term)) : [];
    // Nothing to see in this month: go to the first match, upcoming first.
    const jump =
      view === "calendar" && !found.some((item) => isInMonth(item))
        ? (found.find((item) => isUpcoming(item)) ?? found[0])
        : undefined;
    setQuery(jump ? { q, month: dayKey(jump.startsAt).slice(0, 7) } : { q });
  }
  const value = (n: number) => (ready ? n : "-");

  function pick(code: string) {
    setPicked(code);
    // The panel drops under the schedule on narrow screens.
    document.getElementById("event-details")?.scrollIntoView({ block: "nearest" });
  }

  const header = (
    <>
      <AdminPageHeader
        title={t("nav.events")}
        subtitle={tEvents("subtitle")}
        actions={
          <>
            <SearchBox
              value={search}
              onSearch={onSearch}
              label={tEvents("searchPlaceholder")}
              placeholder={tEvents("searchPlaceholder")}
            />
            <Button asChild className={ADMIN_BTN_PRIMARY}>
              <NextLink href="/admin/events/new">{tEvents("add")}</NextLink>
            </Button>
          </>
        }
      />

      {deleted && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tEvents("deleted", { title: deleted.name })}
        </p>
      )}
    </>
  );

  if (state.status === "error") {
    return (
      <section className="flex flex-col gap-5">
        {header}
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tEvents("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tEvents("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={() => {
              setState({ status: "loading" });
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tEvents("retry")}
          </Button>
        </div>
      </section>
    );
  }

  const last = past.at(-1);
  const chip = (item: CalendarItem, list = false) => {
    const colors = CATEGORY_CLASS[item.category];
    const on = item.code === selected?.code;
    return (
      <button
        key={item.code}
        type="button"
        aria-pressed={on}
        onClick={() => pick(item.code)}
        className={cn(
          "block w-full cursor-pointer rounded-[8px] border px-1.5 py-[7px] xl:px-2 text-left",
          !list && "mt-1.5",
          FOCUS,
          item.status === "draft" ? cn("border-dashed bg-white", colors.border) : colors.soft,
          on && cn(colors.border, "ring-1 ring-current"),
          colors.text,
        )}
      >
        <span className="block text-[11px] font-bold">{formatTime(item.startsAt)}</span>
        <span className="mt-0.5 line-clamp-3 text-[12px] leading-[1.3] font-semibold break-words text-admin-ink">
          {item.title}
          {item.status === "draft" && <span className="sr-only"> ({tEvents("status.draft")})</span>}
        </span>
      </button>
    );
  };

  const calendar = () => {
    const today = dayKey(new Date());
    const shown = inMonth.filter((item) => matches(item));
    const days = [...new Set(shown.map((item) => dayKey(item.startsAt)))];
    return (
      <>
        <div className="mt-[18px] overflow-x-auto max-sm:hidden">
          <div className="min-w-[640px] overflow-hidden rounded-[14px] border border-admin-border">
            <div
              aria-hidden="true"
              className="grid grid-cols-7 bg-admin-soft text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase"
            >
              {WEEKDAYS.map((day) => (
                <span key={day} className="px-3 py-2.5">
                  {tEvents(`weekdays.${day}`)}
                </span>
              ))}
            </div>
            <ol className="grid grid-cols-7">
              {cells.map((key, i) => (
                <li
                  key={key}
                  className={cn(
                    "min-h-[104px] min-w-0 border-t border-admin-border p-1.5 xl:p-2",
                    i % 7 && "border-l",
                    !key.startsWith(month) && "bg-[#faf9f7]",
                  )}
                >
                  <time
                    dateTime={key}
                    aria-current={key === today ? "date" : undefined}
                    className={cn(
                      "inline-flex h-6 min-w-6 items-center rounded-full px-1 text-[12px] font-semibold",
                      key === today
                        ? "justify-center bg-admin-ink text-white"
                        : key.startsWith(month)
                          ? "text-[#4c4944]"
                          : "text-[#746f67]",
                    )}
                  >
                    {Number(key.slice(8))}
                  </time>
                  {ready &&
                    items
                      .filter((item) => dayKey(item.startsAt) === key && matches(item))
                      .map((item) => chip(item))}
                </li>
              ))}
            </ol>
          </div>
        </div>
        <ul className="mt-4 flex flex-col gap-3 sm:hidden">
          {days.map((day) => (
            <li key={day}>
              <h3 className="mb-1.5 text-[12px] font-bold text-admin-muted">
                {formatDay(`${day}T12:00:00+07:00`)}
              </h3>
              <div className="flex flex-col gap-1.5">
                {shown.filter((item) => dayKey(item.startsAt) === day).map((i) => chip(i, true))}
              </div>
            </li>
          ))}
        </ul>
        {ready && shown.length === 0 && (
          <p
            className={cn(
              "mt-4 text-center text-sm text-admin-muted",
              items.length && !needle && "sm:hidden",
            )}
          >
            {tEvents(emptyKey)}
          </p>
        )}
        <p className="mt-3.5 flex flex-wrap gap-x-[18px] gap-y-2 text-[12px] text-admin-muted">
          <span>{tEvents("legendDraft")}</span>
          <span>{tEvents("legendWebinar")}</span>
        </p>
      </>
    );
  };

  const list = () => {
    const types = [...new Set(items.map(typeOf))];
    return (
      <>
        <div
          role="group"
          aria-label={tEvents("filterLabel")}
          className="mt-4 flex flex-wrap gap-1.5"
        >
          {["", ...types].map((type) => (
            <FilterPill
              key={type}
              active={typeFilter === type}
              count={type ? items.filter((i) => typeOf(i) === type).length : items.length}
              onClick={() => setQuery({ type })}
            >
              {type || tEvents("allTypes")}
            </FilterPill>
          ))}
        </div>
        <div className="relative mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-[13px]">
            <caption className="sr-only">{tEvents("caption")}</caption>
            <thead className="border-b border-admin-border text-[11px] tracking-[0.07em] text-admin-muted uppercase">
              <tr>
                {(["title", "category", "type", "starts", "status", "actions"] as const).map(
                  (key) => (
                    <th key={key} scope="col" className="px-2 py-2.5 font-bold">
                      {tEvents(`columns.${key}`)}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((item) => (
                <tr
                  key={item.code}
                  className={cn(
                    "border-b border-admin-line",
                    item.code === selected?.code && "bg-[#fbf7f2]",
                  )}
                >
                  <td className="px-2 py-3">
                    <button
                      type="button"
                      aria-pressed={item.code === selected?.code}
                      onClick={() => pick(item.code)}
                      className={cn("cursor-pointer rounded-sm text-left", FOCUS)}
                    >
                      <span className="block font-semibold">{item.title}</span>
                      <span
                        className={cn(
                          "mt-0.5 block font-mono text-[11px] font-bold",
                          CATEGORY_CLASS[item.category].text,
                        )}
                      >
                        {item.code}
                      </span>
                    </button>
                  </td>
                  <td className="px-2 py-3">{item.category}</td>
                  <td className="px-2 py-3">{typeOf(item)}</td>
                  <td className="px-2 py-3 whitespace-nowrap">
                    <span className="block">{formatDay(item.startsAt)}</span>
                    <span className="mt-0.5 block text-[12px] text-admin-muted">
                      {formatTimeRange(item.startsAt, item.endsAt)}
                    </span>
                  </td>
                  <td className="px-2 py-3">
                    <StatusPill status={item.status} />
                  </td>
                  <td className="px-2 py-3">
                    <NextLink
                      href={item.editHref}
                      aria-label={tEvents("openLabel", { title: item.title })}
                      className="text-[12px] font-bold text-admin-brand hover:underline"
                    >
                      {tEvents("open")}
                    </NextLink>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ready && rows.length === 0 && (
          <p className="mt-6 mb-2 text-center text-sm text-admin-muted">
            {tEvents(items.length === 0 ? "empty" : "noMatch")}
          </p>
        )}
      </>
    );
  };

  return (
    <section className="flex flex-col gap-5">
      {header}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <AdminStatCard
          label={tEvents("stats.upcoming")}
          value={value(upcoming.length)}
          hint={tEvents("stats.upcomingHint", {
            count: upcoming.filter((i) => i.status === "draft").length,
          })}
        />
        <AdminStatCard
          label={tEvents("stats.seats")}
          value={value(upcoming.reduce((sum, i) => sum + (i.capacity ?? 0), 0))}
          hint={tEvents("stats.seatsHint")}
        />
        <AdminStatCard
          label={tEvents("stats.notReady")}
          value={value(upcoming.filter((i) => !isReady(i)).length)}
          hint={tEvents("stats.notReadyHint")}
          tone="warn"
        />
        <AdminStatCard
          label={tEvents("stats.past")}
          value={value(past.length)}
          hint={last ? tEvents("stats.pastHint", { title: last.title }) : tEvents("stats.pastNone")}
        />
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section
          aria-label={tEvents("schedule")}
          className={cn(CARD, "min-w-0 flex-[999_1_640px]")}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {view === "calendar" &&
                ([-1, 1] as const).map((by) => (
                  <button
                    key={by}
                    type="button"
                    aria-label={tEvents(by < 0 ? "previousMonth" : "nextMonth")}
                    disabled={!ready}
                    onClick={() => {
                      setPicked(null);
                      setQuery({ month: shiftMonth(month, by) });
                    }}
                    className={cn(
                      "flex size-9 cursor-pointer items-center justify-center rounded-full border border-admin-control bg-white text-admin-ink hover:bg-admin-soft disabled:opacity-50",
                      FOCUS,
                    )}
                  >
                    {by < 0 ? (
                      <ChevronLeftIcon aria-hidden="true" className="size-4" />
                    ) : (
                      <ChevronRightIcon aria-hidden="true" className="size-4" />
                    )}
                  </button>
                ))}
              {(view === "list" || monthKnown) && (
                <h2 className="ml-1.5 text-lg font-bold" aria-live="polite">
                  {view === "list"
                    ? tEvents("allEvents")
                    : monthTitle.format(new Date(`${month}-01T00:00:00Z`))}
                </h2>
              )}
            </div>
            <div
              role="group"
              aria-label={tEvents("viewLabel")}
              className="flex gap-1 rounded-full bg-[#e9e6e0] p-1"
            >
              {(["calendar", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => setQuery({ view: v === "list" ? v : "" })}
                  className={cn(
                    "h-9 cursor-pointer rounded-full px-4 text-[13px] font-bold",
                    FOCUS,
                    view === v
                      ? "bg-white text-admin-ink shadow-[0_2px_8px_rgba(37,36,34,0.1)]"
                      : "text-[#5a5751]",
                  )}
                >
                  {tEvents(`views.${v}`)}
                </button>
              ))}
            </div>
          </div>
          {state.status === "loading" && (
            <p role="status" className="mt-3 text-sm text-admin-muted">
              {tEvents("loading")}
            </p>
          )}
          {view === "list" ? list() : monthKnown && calendar()}
        </section>

        {ready && (
          <aside
            id="event-details"
            aria-label={tEvents("details")}
            className={cn(CARD, "min-w-0 flex-[1_1_320px] scroll-mt-20")}
          >
            {selected ? (
              <Details item={selected} />
            ) : (
              <p className="text-sm text-admin-muted">
                {tEvents(view === "list" && items.length ? "noMatch" : emptyKey)}
              </p>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: CalendarStatus }) {
  const t = useTranslations("Admin.events.status");
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap",
        STATUS_CLASS[status],
      )}
    >
      {t(status)}
    </span>
  );
}

function Details({ item }: { item: CalendarItem }) {
  const t = useTranslations("Admin.events");
  const rows: [string, ReactNode][] = [
    [t("where"), item.place],
    [t("speaker"), item.speaker === null ? t("toConfirm") : item.speaker],
    [t("fee"), item.fee === 0 ? t("free") : item.fee && `$${item.fee}`],
  ];
  return (
    <>
      <div className="flex items-center justify-between gap-2.5">
        <span className={cn("font-mono text-[13px] font-bold", CATEGORY_CLASS[item.category].text)}>
          {item.code}
        </span>
        <StatusPill status={item.status} />
      </div>
      <h2 className="mt-2.5 text-lg leading-snug font-bold break-words">{item.title}</h2>
      <dl className="mt-3.5 border-b border-admin-line">
        <DetailRow label={t("when")} strong>
          {formatDay(item.startsAt)}
          <br />
          {formatTimeRange(item.startsAt, item.endsAt)}
        </DetailRow>
        {rows.map(
          ([label, content]) =>
            content && (
              <DetailRow key={label} label={label}>
                {content}
              </DetailRow>
            ),
        )}
      </dl>

      {item.status !== "completed" && (
        <>
          <h3 className="mt-5 text-sm font-bold">
            {t("readyTitle")}{" "}
            <span className="font-semibold text-admin-muted">
              {t("readyCount", {
                done: item.checks.filter((c) => c.ok).length,
                total: item.checks.length,
              })}
            </span>
          </h3>
          <ul className="mt-2">
            {item.checks.map(({ key, ok }) => (
              <li
                key={key}
                className="flex min-h-11 items-center gap-2.5 border-t border-admin-line text-[13px]"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-[22px] shrink-0 items-center justify-center rounded-full text-[12px] font-bold",
                    ok ? "bg-[#e7f6ec] text-[#166534]" : "bg-admin-warn-bg text-admin-warn-text",
                  )}
                >
                  {ok ? <CheckIcon className="size-3" strokeWidth={3.6} /> : "!"}
                </span>
                {t(`checks.${key}.${ok ? "ok" : "missing"}`)}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-4 flex flex-wrap gap-2.5 [&>*]:flex-1">
        <Button asChild className={ADMIN_BTN_PRIMARY}>
          <NextLink href={item.editHref}>
            {t(item.type === null ? "openCourse" : "openEvent")}
          </NextLink>
        </Button>
        {item.publicHref && (
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <NextLink href={item.publicHref}>{t("publicPage")}</NextLink>
          </Button>
        )}
      </div>
    </>
  );
}
