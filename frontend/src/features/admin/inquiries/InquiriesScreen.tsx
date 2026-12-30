"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv } from "@/components/admin/csv";
import { setQuery } from "@/components/admin/query";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import {
  ApiError,
  getAdminInquiries,
  setAdminInquiryStatus,
  type AdminInquiry,
} from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import { InquiryDetail, type Failure } from "./InquiryDetail";
import {
  answeredInTime,
  INQUIRY_STATUSES,
  isOverdue,
  parseInquiryFilters,
  receivedAt,
  subjectOf,
} from "./rules";

type LoadState =
  | { attempt: number; status: "error" }
  | { attempt: number; status: "ready"; inquiries: AdminInquiry[]; now: number };

function failureOf(e: unknown): Failure {
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
  if (code === "invalid_status") return "invalidStatus";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

/** Stacked layout (phones): the message sits under the list, so move to it. */
function moveToMessage(list: HTMLElement | null, card: HTMLElement | null) {
  if (!list || !card || card.offsetTop <= list.offsetTop) return;
  card.scrollIntoView({ block: "start" });
  card.focus({ preventScroll: true });
}

// T5.8b: inquiries inbox for Admins and Coordinators. ?status=, ?q= and ?id= live in the URL.
export function InquiriesScreen() {
  const tAdmin = useTranslations("Admin");
  const t = useTranslations("Admin.inquiries");
  const searchParams = useSearchParams();
  const { status } = parseInquiryFilters(searchParams);
  const query = searchParams.get("q") ?? "";
  const id = searchParams.get("id");

  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const state = loaded?.attempt === attempt ? loaded : { status: "loading" as const };
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ id: string; failure: Failure } | null>(null);
  const [notice, setNotice] = useState("");
  const listRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const moveOnSelect = useRef(false);
  const saves = useRef(0);

  useEffect(() => {
    let active = true;
    getAdminInquiries({}).then(
      ({ inquiries }) => {
        if (active) setLoaded({ attempt, status: "ready", inquiries, now: Date.now() });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (active && errorStatus(e) !== 401) setLoaded({ attempt, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  // Reloads behind the current rows and keeps them if it fails.
  const refresh = useCallback(() => {
    const before = saves.current;
    getAdminInquiries({}).then(
      ({ inquiries }) => {
        // A status saved meanwhile is newer than this answer.
        if (before !== saves.current) return;
        setLoaded((prev) =>
          prev?.status === "ready" ? { ...prev, inquiries, now: Date.now() } : prev,
        );
      },
      () => {},
    );
  }, []);

  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [refresh]);

  const ready = state.status === "ready" ? state : null;
  const all = ready?.inquiries ?? [];
  const now = ready?.now ?? 0;
  const needle = query.trim().toLowerCase();
  const rows = all.filter(
    (i) =>
      (!status || i.status === status) &&
      `${i.name} ${i.email} ${i.id} ${i.message}`.toLowerCase().includes(needle),
  );
  const selected = id ? all.find((i) => i.id === id) : rows[0];
  const open = all.filter((i) => i.status === "open");
  const late = open.filter((i) => isOverdue(i, now)).length;
  const inTime = answeredInTime(all, now);
  const counts = { open: open.length, closed: all.length - open.length };
  const stat = (value: number | string) => (ready ? value : "–");

  useEffect(() => {
    if (!moveOnSelect.current) return;
    moveOnSelect.current = false;
    moveToMessage(listRef.current, cardRef.current);
  }, [selected?.id]);

  function when(iso: string) {
    const { today, text } = receivedAt(iso, now);
    return today ? t("today", { time: text }) : text;
  }

  function select(next: string) {
    // A new selection renders later, so the effect above moves to it once it is on screen.
    if (next === selected?.id) moveToMessage(listRef.current, cardRef.current);
    else moveOnSelect.current = true;
    setQuery({ id: next });
    setFailed(null);
  }

  async function toggleStatus(inquiry: AdminInquiry) {
    if (saving) return;
    const next = inquiry.status === "open" ? "closed" : "open";
    setSaving(inquiry.id);
    setFailed(null);
    setNotice("");
    // Pin the selection so the card stays when this row leaves the current filter.
    setQuery({ id: inquiry.id });
    try {
      const { inquiry: saved } = await setAdminInquiryStatus(inquiry.id, next);
      saves.current += 1;
      setLoaded((prev) =>
        prev?.status === "ready"
          ? {
              ...prev,
              inquiries: prev.inquiries.map((i) => (i.id === saved.id ? saved : i)),
              now: Date.now(),
            }
          : prev,
      );
      setNotice(t(`changed.${next}`));
    } catch (e) {
      if (errorStatus(e) === 401) return;
      const failure = failureOf(e);
      setFailed({ id: inquiry.id, failure });
      if (failure === "invalidStatus") refresh();
    } finally {
      setSaving(null);
    }
  }

  function exportCsv() {
    const headers = [
      ...(["id", "name", "email", "phone", "topic", "locale", "message"] as const),
      ...(["received", "status", "closedAt"] as const),
    ];
    downloadCsv(
      "inquiries.csv",
      buildCsv(
        headers.map((key) => t(`csv.${key}`)),
        rows.map((i) => [
          i.id,
          i.name,
          i.email,
          i.phone,
          t(`topics.${i.topic}`),
          t(`locales.${i.locale}`),
          i.message,
          formatCourseDate(i.createdAt),
          t(`status.${i.status}`),
          i.closedAt ? formatCourseDate(i.closedAt) : "",
        ]),
      ),
    );
  }

  return (
    <section className="flex flex-col">
      <AdminPageHeader
        title={tAdmin("nav.inquiries")}
        subtitle={t("subtitle")}
        actions={
          <>
            <SearchBox
              value={query}
              onSearch={(q) => setQuery({ q })}
              label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!rows.length}
              onClick={exportCsv}
              className={ADMIN_BTN_OUTLINE}
            >
              {t("exportCsv")}
            </Button>
          </>
        }
      />

      <div className="mt-7 grid grid-cols-[repeat(auto-fit,minmax(min(190px,100%),1fr))] gap-4">
        <AdminStatCard label={t("stats.new")} value={stat(counts.open)} hint={t("stats.newHint")} />
        <AdminStatCard
          label={t("stats.late")}
          value={stat(late)}
          hint={t("stats.lateHint")}
          tone={!ready ? "default" : late ? "warn" : "success"}
        />
        <AdminStatCard
          label={t("stats.group")}
          value={stat(open.filter((i) => i.topic === "corporate").length)}
          hint={t("stats.groupHint")}
        />
        <AdminStatCard
          label={t("stats.inTime")}
          value={stat(inTime === null ? "–" : `${inTime}%`)}
          hint={t("stats.inTimeHint")}
        />
      </div>

      <p role="status" className="sr-only">
        {notice}
      </p>

      {state.status === "error" ? (
        <div role="alert" className={cn(ADMIN_PANEL, "mt-5 p-6")}>
          <h2 className="text-lg font-bold">{t("loadErrorTitle")}</h2>
          <p className="mt-1 text-sm text-admin-muted">{t("loadErrorText")}</p>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-4", ADMIN_BTN_OUTLINE)}
            onClick={() => setAttempt((n) => n + 1)}
          >
            {t("retry")}
          </Button>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap items-start gap-5">
          <section
            ref={listRef}
            aria-label={t("caption")}
            aria-busy={!ready}
            className="min-w-0 grow basis-[340px] overflow-hidden rounded-[20px] border border-admin-border bg-white max-sm:basis-full"
          >
            <div
              role="group"
              aria-label={t("filters.legend")}
              className="flex flex-wrap gap-1.5 px-5 pt-5 pb-3.5"
            >
              <FilterPill
                active={!status}
                count={ready ? all.length : undefined}
                onClick={() => setQuery({ status: "" })}
              >
                {t("filters.all")}
              </FilterPill>
              {INQUIRY_STATUSES.map((s) => (
                <FilterPill
                  key={s}
                  active={status === s}
                  count={ready ? counts[s] : undefined}
                  onClick={() => setQuery({ status: s })}
                >
                  {t(`status.${s}`)}
                </FilterPill>
              ))}
            </div>

            {!ready ? (
              <div role="status" aria-label={t("loading")}>
                {[0, 1, 2, 3].map((n) => (
                  <div key={n} className="border-t border-admin-line px-5 py-4">
                    <div className="h-16 animate-pulse rounded-md bg-admin-soft" />
                  </div>
                ))}
              </div>
            ) : rows.length ? (
              <ul>
                {rows.map((i) => {
                  const overdue = isOverdue(i, now);
                  const on = i.id === selected?.id;
                  return (
                    <li key={i.id} className="border-t border-admin-line">
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => select(i.id)}
                        className={cn(
                          "block w-full cursor-pointer px-5 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/30 focus-visible:ring-inset",
                          on ? "bg-[#fbf7f2]" : "hover:bg-admin-soft",
                        )}
                      >
                        <span className="flex justify-between gap-2.5 text-[13px] leading-[17px]">
                          <span
                            className={cn(
                              "min-w-0 truncate",
                              i.status === "open" ? "font-bold" : "font-semibold",
                            )}
                          >
                            {i.name}
                          </span>
                          <span
                            className={cn(
                              "text-xs whitespace-nowrap",
                              overdue ? "font-bold text-admin-warn-text" : "text-admin-muted",
                            )}
                          >
                            {overdue ? t("overdue") : when(i.createdAt)}
                          </span>
                        </span>
                        <span className="mt-1 block truncate text-[13px] leading-[1.45] text-[#4c4944]">
                          {subjectOf(i.message)}
                        </span>
                        <span className="mt-2 flex items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-1 text-[11px] leading-[14px] font-bold whitespace-nowrap",
                              i.status === "open"
                                ? "bg-[#fdecec] text-[#b91c1c]"
                                : "bg-admin-line text-[#4c4944]",
                            )}
                          >
                            {t(`status.${i.status}`)}
                          </span>
                          <span className="text-xs text-admin-muted">{t(`topics.${i.topic}`)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="border-t border-admin-line px-5 pt-7 pb-8 text-center text-sm text-admin-muted">
                {all.length ? t("emptyFiltered") : t("empty")}
              </p>
            )}
          </section>

          {selected ? (
            <InquiryDetail
              ref={cardRef}
              inquiry={selected}
              now={now}
              when={when(selected.createdAt)}
              draft={drafts[selected.id] ?? ""}
              onDraft={(text) => {
                // Pin the card so a reload with a newer message cannot swap it mid-reply.
                if (!id) setQuery({ id: selected.id });
                setDrafts((prev) => ({ ...prev, [selected.id]: text }));
              }}
              saving={saving === selected.id}
              busy={saving !== null}
              failure={failed?.id === selected.id ? failed.failure : null}
              onToggleStatus={() => void toggleStatus(selected)}
            />
          ) : ready && id ? (
            <p className={cn(ADMIN_PANEL, "grow-[999] basis-[520px] p-6 text-sm text-admin-muted")}>
              {t("notFound", { id })}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
