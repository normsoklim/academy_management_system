"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { errorStatus } from "@/features/auth/components/FormParts";
import { formatCents } from "@/lib/api/phase2";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  DetailRow,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import {
  getAllMemberships,
  getMembershipReport,
  resumeMembership,
  sendRenewalReminder,
  type AdminMembership,
  type MembershipPayment,
  type MembershipReport,
} from "./api";
import { CancelMembershipDialog, failureOf } from "./MembershipActionDialog";
import {
  BOARD_STATUSES,
  boardStatus,
  cambodiaDate,
  daysLeft,
  nextDate,
  renewalWeeks,
  selectMember,
  type BoardStatus,
} from "./rules";

const TONE: Record<BoardStatus, StatusTone> = {
  waiting: "warning",
  active: "success",
  ending: "info",
  expired: "danger",
  cancelled: "neutral",
};
const PAYMENT_TONE: Record<MembershipPayment["status"], StatusTone> = {
  pending_verification: "warning",
  paid: "success",
  failed: "danger",
};

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Asia/Phnom_Penh" });
  // en-GB writes "Sept"; the design uses three letters.
  return (time: string | number) => format.format(new Date(time)).replace("Sept", "Sep");
};
const fullDay = formatter({ day: "numeric", month: "short", year: "numeric" });
const shortDay = formatter({ day: "numeric", month: "short" });

const initials = (name: string) =>
  name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const CARD = cn(ADMIN_PANEL, "rounded-[20px] px-6 py-[22px]");
const LINK =
  "rounded-sm font-bold text-admin-brand outline-none hover:underline focus-visible:ring-3 focus-visible:ring-admin-ink/20";

type Notice = { kind: "cancelled" | "kept" | "reminded"; name: string };

type Data = { memberships: AdminMembership[]; report: MembershipReport; now: number };
type LoadState = { attempt: number } & ({ status: "error" } | ({ status: "ready" } & Data));

const monthRange = (now: number) => {
  const to = cambodiaDate(now);
  return { from: `${to.slice(0, 8)}01`, to };
};

// P2.2: subscribers and renewals (GET /api/admin/memberships, memberships.manage only).
export function MembershipsScreen() {
  const t = useTranslations("Admin");
  const tm = useTranslations("Admin.memberships");
  const role = useSession().user?.role;
  const params = useSearchParams();
  const filter = BOARD_STATUSES.find((s) => s === params.get("status"));
  const query = params.get("q") ?? "";
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<AdminMembership | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  // The cancel dialog moves focus itself as it closes.
  useEffect(() => {
    if (notice && notice.kind !== "cancelled") noticeRef.current?.focus();
  }, [notice]);

  useEffect(() => {
    let active = true;
    const now = Date.now();
    Promise.all([getAllMemberships(), getMembershipReport(monthRange(now))]).then(
      ([memberships, report]) => {
        if (active) setLoaded({ attempt, status: "ready", memberships, report, now });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ attempt, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const current = loaded?.attempt === attempt ? loaded : null;
  const data = current?.status === "ready" ? current : null;
  const all = data?.memberships ?? [];
  const needle = query.trim().toLowerCase();
  const rows = all.filter(
    (m) =>
      (!filter || boardStatus(m) === filter) &&
      `${m.name} ${m.studentId ?? ""}`.toLowerCase().includes(needle),
  );
  const selected = selectMember(all, rows, selectedId);
  const count = (s: BoardStatus) => all.filter((m) => boardStatus(m) === s).length;
  const renewingSoon = data
    ? all.filter((m) => {
        const left = daysLeft(m, data.now);
        return m.status === "active" && left !== null && left >= 0 && left < 7;
      }).length
    : "-";

  function replace(member: AdminMembership) {
    setLoaded((state) =>
      state?.status === "ready"
        ? {
            ...state,
            memberships: state.memberships.map((m) => (m.id === member.id ? member : m)),
          }
        : state,
    );
    // Keep the changed member in the panel even when the pill no longer lists them.
    setSelectedId(member.id);
    // The counts changed too; if this refresh fails the old figures stay until a reload.
    getMembershipReport(monthRange(Date.now())).then(
      (report) => setLoaded((state) => (state?.status === "ready" ? { ...state, report } : state)),
      () => undefined,
    );
  }

  // A new filter or search selects from its own rows again.
  function show(next: Record<string, string>) {
    setSelectedId(null);
    setQuery(next);
  }

  const showPayments = features.payments && role && can(role, "finance.view");
  const showSettings = features.system && role && can(role, "system.manage");

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.memberships")}
        subtitle={tm("subtitle")}
        actions={
          <>
            <SearchBox
              value={query}
              onSearch={(q) => show({ q })}
              label={tm("search")}
              placeholder={tm("searchPlaceholder")}
            />
            <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
              <NextLink href="/membership" target="_blank" rel="noopener">
                {tm("publicPage")}
              </NextLink>
            </Button>
          </>
        }
      />

      {current?.status === "error" ? (
        <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tm("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm text-admin-muted">{tm("loadErrorText")}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={() => setAttempt((n) => n + 1)}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tm("retry")}
          </Button>
        </div>
      ) : !data ? (
        <p role="status" className={cn(CARD, "text-sm text-admin-muted")}>
          {tm("loading")}
        </p>
      ) : (
        <>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <AdminStatCard
              label={tm("stats.active")}
              value={data.report.summary.active}
              hint={tm("stats.activeHint", { count: count("ending") })}
            />
            <AdminStatCard
              label={tm("stats.soon")}
              value={renewingSoon}
              hint={tm("stats.soonHint")}
            />
            {/* AdminStatCard takes a text hint only; this card needs a link. */}
            <div className={cn(ADMIN_PANEL, "min-w-0 rounded-[18px] px-[22px] py-5")}>
              <p className="text-[13px] text-admin-muted">{tm("stats.waiting")}</p>
              <p className="mt-2 text-[32px] leading-tight font-bold text-admin-warn-text tabular-nums">
                {count("waiting")}
              </p>
              {showPayments ? (
                <p className="mt-1 text-[12px] leading-snug">
                  <NextLink href="/admin/payments?type=membership" className={LINK}>
                    {tm("stats.openPayments")}
                  </NextLink>
                </p>
              ) : null}
            </div>
            <AdminStatCard
              label={tm("stats.expired")}
              value={data.report.summary.expired}
              hint={tm("stats.expiredHint")}
            />
          </div>

          <RenewalsAhead memberships={all} now={data.now} />

          {notice ? (
            <p
              ref={noticeRef}
              tabIndex={-1}
              role="status"
              className="flex scroll-mt-20 items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
            >
              <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {tm(`notice.${notice.kind}`, { name: notice.name })}
            </p>
          ) : null}

          <div className="flex flex-wrap items-start gap-5">
            <section aria-label={tm("caption")} className={cn(CARD, "min-w-0 flex-[999_1_640px]")}>
              <div role="group" aria-label={tm("filterLegend")} className="flex flex-wrap gap-1.5">
                <FilterPill
                  active={!filter}
                  count={all.length}
                  onClick={() => show({ status: "" })}
                >
                  {tm("all")}
                </FilterPill>
                {BOARD_STATUSES.map((s) => (
                  <FilterPill
                    key={s}
                    active={filter === s}
                    count={count(s)}
                    onClick={() => show({ status: s })}
                  >
                    {tm(`status.${s}`)}
                  </FilterPill>
                ))}
              </div>
              <div
                className="mt-3.5 overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-label={tm("caption")}
              >
                <table className="w-full min-w-[640px] border-collapse text-[13px]">
                  <caption className="sr-only">{tm("caption")}</caption>
                  <thead>
                    <tr className="text-[11px] tracking-[0.07em] text-admin-muted uppercase">
                      {(["member", "since", "next", "saved", "status"] as const).map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className={cn(
                            "border-b border-admin-border px-2 py-2.5 text-left font-bold",
                            column === "saved" && "text-right",
                          )}
                        >
                          {tm(`columns.${column}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((m) => (
                      <MemberRow
                        key={m.id}
                        member={m}
                        selected={m.id === selected?.id}
                        now={data.now}
                        onSelect={() => setSelectedId(m.id)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
              {rows.length === 0 ? (
                <p className="mt-6 mb-2 text-center text-sm text-admin-muted">
                  {tm(all.length ? "emptyFiltered" : "empty")}
                </p>
              ) : null}
              <p className="mt-3.5 text-[12px] text-admin-muted">
                {tm.rich("footer", {
                  shown: rows.length,
                  total: all.length,
                  settings: (chunks) =>
                    showSettings ? (
                      <NextLink href="/admin/settings?tab=pricing" className={LINK}>
                        {chunks}
                      </NextLink>
                    ) : (
                      chunks
                    ),
                })}
              </p>
            </section>
            {selected ? (
              <aside
                aria-label={tm("panel.label")}
                className={cn(CARD, "min-w-0 flex-[1_1_320px]")}
              >
                <MemberPanel
                  key={selected.id}
                  member={selected}
                  onStart={() => setNotice(null)}
                  onChanged={(member, kind) => {
                    setNotice({ kind, name: member.name });
                    replace(member);
                  }}
                  onCancel={(trigger) => {
                    triggerRef.current = trigger;
                    setNotice(null);
                    setCancelling(selected);
                  }}
                />
              </aside>
            ) : null}
          </div>
        </>
      )}
      <CancelMembershipDialog
        member={cancelling}
        onClose={() => setCancelling(null)}
        onDone={(member) => {
          setNotice({ kind: "cancelled", name: member.name });
          replace(member);
        }}
        triggerRef={triggerRef}
        noticeRef={noticeRef}
      />
    </section>
  );
}

function MemberRow({
  member: m,
  selected,
  now,
  onSelect,
}: {
  member: AdminMembership;
  selected: boolean;
  now: number;
  onSelect: () => void;
}) {
  const tm = useTranslations("Admin.memberships");
  const next = nextDate(m);
  const status = boardStatus(m);
  const cell = "border-b border-admin-line px-2 py-3 align-middle";
  return (
    // The name button is the keyboard way in; the row click is a shortcut for the pointer.
    <tr onClick={onSelect} className={cn("cursor-pointer", selected && "bg-[#fbf7f2]")}>
      <td className={cell}>
        <button
          type="button"
          aria-pressed={selected}
          className="flex cursor-pointer items-center gap-2.5 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
        >
          <span
            aria-hidden="true"
            className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-admin-line text-[12px] font-bold"
          >
            {initials(m.name)}
          </span>
          <span className="leading-tight">
            <span className="block font-semibold">{m.name}</span>
            <span className="mt-0.5 block font-mono text-[11px] whitespace-nowrap text-admin-muted">
              {m.studentId ?? tm("noStudentId")}
            </span>
          </span>
        </button>
      </td>
      <td className={cn(cell, "whitespace-nowrap text-[#4c4944]")}>
        {m.startedAt ? fullDay(m.startedAt) : tm("next.notStarted")}
      </td>
      <td className={cn(cell, "whitespace-nowrap")}>
        <p className="leading-tight font-semibold">
          <NextDay date={next.date} now={now} />
        </p>
        <p className="mt-0.5 text-[12px] leading-tight text-admin-muted">
          {tm(`next.${next.note}`)}
        </p>
      </td>
      <td className={cn(cell, "text-right tabular-nums")}>{formatCents(m.savedCents)}</td>
      <td className={cell}>
        <StatusBadge tone={TONE[status]}>{tm(`status.${status}`)}</StatusBadge>
      </td>
    </tr>
  );
}

function NextDay({ date, now }: { date: string | null; now: number }) {
  const tm = useTranslations("Admin.memberships.next");
  if (!date) return "-";
  return cambodiaDate(Date.parse(date)) === cambodiaDate(now) ? tm("today") : shortDay(date);
}

function RenewalsAhead({ memberships, now }: { memberships: AdminMembership[]; now: number }) {
  const tm = useTranslations("Admin.memberships.renewals");
  const weeks = renewalWeeks(memberships, now).map((w) => {
    const [from, to] = [shortDay(w.from), shortDay(w.to)];
    // "23–29 Dec" inside one month, "30 Dec–5 Jan" across two.
    const sameMonth = from.split(" ")[1] === to.split(" ")[1];
    return { ...w, label: `${sameMonth ? from.split(" ")[0] : from}–${to}` };
  });
  const total = weeks.reduce((sum, w) => sum + w.count, 0);
  const max = Math.max(...weeks.map((w) => w.count));
  const busiest = weeks.find((w) => w.count === max)!;
  return (
    <section
      aria-labelledby="renewals-ahead"
      className={cn(CARD, "flex flex-wrap items-center gap-x-10 gap-y-5")}
    >
      <div className="flex-[1_1_220px]">
        <h2 id="renewals-ahead" className="text-lg font-bold">
          {tm("title")}
        </h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-admin-muted">
          {total ? tm("summary", { count: total, date: shortDay(busiest.from) }) : tm("none")}
        </p>
      </div>
      <ul className="grid flex-[3_1_480px] grid-cols-5 gap-2 sm:gap-3 max-lg:basis-full">
        {weeks.map((w) => (
          <li key={w.from} className="min-w-0">
            <div aria-hidden="true" className="flex h-14 items-end">
              <div
                className={cn(
                  "w-full rounded-t-[8px] rounded-b-[3px]",
                  w === busiest && max ? "bg-[#e3262e]" : "bg-[#d6d1c8]",
                )}
                style={{ height: max ? Math.max(3, (w.count / max) * 56) : 3 }}
              />
            </div>
            <p className="mt-2 flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-[12px]">
              <span className="text-admin-muted">{w.label}</span>
              <strong className="tabular-nums">{w.count}</strong>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function MemberPanel({
  member: m,
  onStart,
  onChanged,
  onCancel,
}: {
  member: AdminMembership;
  onStart: () => void;
  onChanged: (member: AdminMembership, kind: "kept" | "reminded") => void;
  onCancel: (trigger: HTMLElement) => void;
}) {
  const tm = useTranslations("Admin.memberships");
  const role = useSession().user?.role;
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<ReturnType<typeof failureOf>>(null);
  const next = nextDate(m);
  const status = boardStatus(m);
  const canManage = role && can(role, "memberships.manage");
  const checkPayment =
    status === "waiting" && features.payments && role && can(role, "finance.view");

  async function run(action: typeof resumeMembership, kind: "kept" | "reminded") {
    onStart();
    setBusy(true);
    setFailure(null);
    try {
      onChanged((await action(m.id)).membership, kind);
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setBusy(false);
    }
  }

  let explain: BoardStatus | "grace" = status;
  if (m.status === "grace") explain = "grace";
  const row = "py-2.5";
  const button = "h-9 w-full rounded-full text-[13px]";
  return (
    <>
      <div className="rounded-[16px] bg-[#17211c] px-5 py-[18px] text-white">
        <div className="flex items-center justify-between gap-2.5">
          <span className="text-[11px] font-bold tracking-[0.14em] text-[#cbd5e1]">
            {tm("panel.card")}
          </span>
          <StatusBadge tone={TONE[status]}>{tm(`status.${status}`)}</StatusBadge>
        </div>
        <h2 className="mt-[26px] text-xl font-bold break-words">{m.name}</h2>
        <p className="mt-1.5 flex flex-wrap justify-between gap-1.5 text-[12px] text-[#cbd5e1]">
          <span className="font-mono">{m.studentId ?? tm("noStudentId")}</span>
          <span>{tm("panel.monthly", { percent: m.discountPercent })}</span>
        </p>
      </div>
      <p className="mt-3.5 text-[13px] leading-relaxed text-[#4c4944]">
        {tm(`explain.${explain}`)}
      </p>
      <dl className="mt-3.5 border-b border-admin-line">
        <DetailRow label={tm(`next.${next.note}`)} strong>
          {next.date ? shortDay(next.date) : "-"}
        </DetailRow>
        <DetailRow label={tm("panel.paysBy")}>{tm(`method.${m.paymentMethod}`)}</DetailRow>
        <DetailRow label={tm("panel.courses")}>{m.memberCourseCount}</DetailRow>
      </dl>
      <h3 className="mt-[18px] text-sm font-bold">{tm("panel.payments")}</h3>
      {m.payments.length === 0 ? (
        <p className={cn(row, "text-[12px] text-admin-muted")}>{tm("panel.noPayments")}</p>
      ) : (
        <ul className="mt-2.5 flex flex-col gap-2">
          {m.payments.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-2.5 rounded-[10px] bg-admin-soft px-3 py-2.5 text-[12px]"
            >
              <span className="leading-tight">
                <strong className="block">{formatCents(p.amountCents)}</strong>
                <span className="mt-0.5 block text-admin-muted">
                  {m.status === "pending_payment"
                    ? tm("panel.firstMonth", { date: fullDay(p.at) })
                    : fullDay(p.at)}
                </span>
              </span>
              <StatusBadge tone={PAYMENT_TONE[p.status]}>{tm(`payment.${p.status}`)}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-col gap-2">
        {failure ? (
          <p role="alert" className="text-[13px] font-semibold text-destructive">
            {tm(`dialog.errors.${failure}`)}
          </p>
        ) : null}
        {checkPayment ? (
          <Button asChild className={button}>
            <NextLink href={`/admin/payments?type=membership&q=${encodeURIComponent(m.email)}`}>
              {tm("panel.checkPayment")}
            </NextLink>
          </Button>
        ) : null}
        {canManage && (status === "active" || status === "expired") ? (
          <Button
            type="button"
            className={button}
            disabled={busy || m.reminderSentAt !== null}
            onClick={() => void run(sendRenewalReminder, "reminded")}
          >
            {tm(m.reminderSentAt ? "panel.reminderSent" : "panel.remind")}
          </Button>
        ) : null}
        {canManage && status === "active" ? (
          <Button
            type="button"
            variant="cancel"
            className={button}
            onClick={(e) => onCancel(e.currentTarget)}
          >
            {tm("panel.cancel")}
          </Button>
        ) : null}
        {canManage && status === "ending" ? (
          <Button
            type="button"
            variant="outline"
            className={cn(button, ADMIN_BTN_OUTLINE)}
            disabled={busy}
            onClick={() => void run(resumeMembership, "kept")}
          >
            {tm("panel.keep")}
          </Button>
        ) : null}
      </div>
    </>
  );
}
