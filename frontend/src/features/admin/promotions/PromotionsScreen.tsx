"use client";

import NextLink from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { StatusBadge } from "@/components/ui/status-badge";
import { errorStatus } from "@/features/auth/components/FormParts";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import { CodePriceCheck } from "./CodePriceCheck";
import {
  changePromoCode,
  CODE_STATUSES,
  getPromoCodes,
  usd,
  type CodeAction,
  type CodeStatus,
  type PromoCode,
  type PromoCodeList,
} from "./codes";
import { LoadError } from "./LoadError";
import { NewCodeForm } from "./NewCodeForm";

const TONE = {
  live: "success",
  scheduled: "info",
  paused: "warning",
  draft: "neutral",
  ended: "neutral",
} as const satisfies Record<CodeStatus, string>;
const CARD = "min-w-0 rounded-[20px] border border-admin-border bg-white px-6 py-[22px]";
const COLUMNS = ["code", "discount", "dates", "used", "status", "action"] as const;
const CELL = "border-b border-admin-line px-2 py-3 align-middle";

/** "14 Dec" for a YYYY-MM-DD day. */
const shortDay = (day: string) =>
  `${Number(day.slice(8))} ${new Date(day).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}`;

function actionFor(c: PromoCode): CodeAction | null {
  if (c.status === "live") return "pause";
  if (c.status === "paused") return "resume";
  if (c.status === "scheduled") return "stop";
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });
  return c.status === "draft" && c.endsOn && c.endsOn >= today ? "schedule" : null;
}

export function PromotionsScreen() {
  const t = useTranslations("Admin");
  const tc = useTranslations("Admin.promotions.codes");
  const params = useSearchParams();
  const filter = CODE_STATUSES.find((s) => s === params.get("state"));
  const query = params.get("q") ?? "";
  const role = useSession().user?.role;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ attempt: number; data: PromoCodeList | null } | null>(
    null,
  );
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState("");
  const newButton = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const canManage = role ? can(role, "promotions.manage") : false;

  useEffect(() => {
    let active = true;
    getPromoCodes().then(
      (data) => active && setLoaded({ attempt, data }),
      (e) => active && errorStatus(e) !== 401 && setLoaded({ attempt, data: null }),
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const current = loaded?.attempt === attempt ? loaded : null;
  const data = current?.data;
  const all = data?.promoCodes ?? [];
  const count = (s: CodeStatus) => all.filter((c) => c.status === s).length;
  const needle = query.trim().toLowerCase();
  const rows = all.filter(
    (c) =>
      (!filter || c.status === filter) &&
      `${c.code} ${tc(`scope.${c.scope}`)}`.toLowerCase().includes(needle),
  );

  const closeForm = () => {
    setFormOpen(false);
    newButton.current?.focus();
  };

  /** Refreshes the list without the loading state, so the table stays put. */
  async function reload() {
    const next = await getPromoCodes();
    setLoaded({ attempt, data: next });
  }

  async function act(c: PromoCode, action: CodeAction) {
    if (busy) return;
    setBusy(true);
    setFailed("");
    setNotice("");
    try {
      const { promoCode } = await changePromoCode(c.code, action);
      // A status move leaves the summary as it is, so the returned code is all that changed.
      setLoaded(
        (l) =>
          l && {
            ...l,
            data: l.data && {
              ...l.data,
              promoCodes: l.data.promoCodes.map((x) => (x.code === c.code ? promoCode : x)),
            },
          },
      );
      setNotice(tc("notice.changed", { code: c.code, status: tc(`status.${promoCode.status}`) }));
      // The pressed button goes away with its row or action: keep the keyboard on the table.
      if ((filter && promoCode.status !== filter) || !actionFor(promoCode))
        tableRef.current?.focus();
    } catch (e) {
      if (errorStatus(e) === 401) return;
      setFailed(tc("notice.failed", { code: c.code }));
      // The code changed elsewhere or ended overnight: show its real status.
      if (errorStatus(e) === 409) {
        tableRef.current?.focus();
        await reload().catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  }

  async function saved(c: PromoCode) {
    closeForm();
    setQuery({ state: "", q: "" });
    setFailed("");
    setNotice(tc("notice.saved", { code: c.code }));
    await reload().catch(() => setAttempt((n) => n + 1));
  }

  const figure = (value: number | string) => (data ? value : "...");

  const standing = data?.standing;
  const tiers = standing?.groupTiers.filter((x) => x.percent !== null) ?? [];
  const percents = tiers.map((x) => x.percent ?? 0);
  const largest = Math.max(1, ...tiers.map((x) => x.max ?? x.min));
  const always = [
    {
      key: "earlyBird",
      value: standing ? `${standing.earlyBirdPercent}%` : "...",
      text: standing ? tc("always.earlyBird.text", { days: standing.earlyBirdDays }) : null,
    },
    {
      key: "group",
      value: tiers.length
        ? tc("always.range", { min: Math.min(...percents), max: Math.max(...percents) })
        : "...",
      text: tiers.length
        ? tc("always.group.text", {
            min: Math.min(...tiers.map((x) => x.min)),
            max: largest,
            quote: largest + 1,
          })
        : null,
    },
    {
      key: "member",
      value: standing ? `${standing.memberPercent}%` : "...",
      text: tc("always.member.text"),
    },
  ] as const;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.promotions")}
        subtitle={tc("subtitle")}
        actions={
          <>
            <SearchBox
              value={query}
              onSearch={(q) => setQuery({ q })}
              label={tc("search")}
              placeholder={tc("search")}
            />
            {canManage && !(current && !data) ? (
              <Button
                ref={newButton}
                type="button"
                aria-expanded={formOpen}
                onClick={() => {
                  setFormOpen(true);
                  formRef.current?.querySelector("input")?.focus();
                }}
              >
                {tc("new")}
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={tc("stats.live")}
          value={figure(count("live"))}
          hint={tc("stats.liveHint")}
        />
        <AdminStatCard
          label={tc("stats.soon")}
          value={figure(count("scheduled"))}
          hint={tc("stats.soonHint")}
        />
        <AdminStatCard
          label={tc("stats.uses", { date: data ? shortDay(data.summary.since) : "..." })}
          value={figure(data?.summary.uses ?? 0)}
          hint={tc("stats.usesHint")}
        />
        <AdminStatCard
          label={tc("stats.given")}
          value={figure(usd(data?.summary.discountGivenCents ?? 0))}
          hint={tc("stats.givenHint")}
        />
      </div>
      <p role="status" className="sr-only">
        {notice}
      </p>
      {failed ? (
        <p
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          {failed}
        </p>
      ) : null}
      {current && !data ? (
        <LoadError
          title={tc("loadErrorTitle")}
          text={tc("loadErrorText")}
          retry={tc("retry")}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : (
        <div className="flex flex-wrap items-start gap-5">
          <div className="flex min-w-0 flex-[999_1_640px] flex-col gap-5">
            <section aria-label={tc("caption")} className={CARD}>
              <div role="group" aria-label={tc("filterLabel")} className="flex flex-wrap gap-1.5">
                <FilterPill
                  active={!filter}
                  count={all.length}
                  onClick={() => setQuery({ state: "" })}
                >
                  {tc("all")}
                </FilterPill>
                {CODE_STATUSES.map((s) => (
                  <FilterPill
                    key={s}
                    active={filter === s}
                    count={count(s)}
                    onClick={() => setQuery({ state: s })}
                  >
                    {tc(`status.${s}`)}
                  </FilterPill>
                ))}
              </div>
              <div
                ref={tableRef}
                role="region"
                aria-label={tc("caption")}
                tabIndex={0}
                className="mt-3.5 overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
              >
                <table className="w-full min-w-[680px] border-collapse text-left text-[13px] leading-tight">
                  <caption className="sr-only">{tc("caption")}</caption>
                  <thead>
                    <tr className="text-[11px] tracking-[0.8px] text-admin-muted uppercase">
                      {COLUMNS.map((column) => (
                        <th
                          key={column}
                          scope="col"
                          className="border-b border-admin-border px-2 py-2.5 font-bold"
                        >
                          {tc(`columns.${column}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((c) => {
                      const action = canManage ? actionFor(c) : null;
                      return (
                        <tr key={c.code}>
                          <td className={CELL}>
                            <p className="font-mono text-sm leading-tight font-bold">{c.code}</p>
                            <p className="mt-[3px] text-[12px] text-admin-muted">
                              {tc(`scope.${c.scope}`)}
                            </p>
                          </td>
                          <td className={cn(CELL, "text-[15px] font-bold whitespace-nowrap")}>
                            {c.percentOff === null
                              ? usd(c.amountOffCents ?? 0)
                              : `${c.percentOff}%`}
                          </td>
                          <td className={cn(CELL, "whitespace-nowrap text-[#4c4944]")}>
                            {!c.startsOn || !c.endsOn
                              ? tc("notSet")
                              : `${
                                  c.startsOn.slice(0, 7) === c.endsOn.slice(0, 7)
                                    ? Number(c.startsOn.slice(8))
                                    : shortDay(c.startsOn)
                                } – ${shortDay(c.endsOn)}`}
                          </td>
                          <td className={cn(CELL, "min-w-[116px] text-[12px]")}>
                            {c.maxUses === null
                              ? tc("usedNoLimit", { used: c.usedCount })
                              : tc("usedOf", { used: c.usedCount, max: c.maxUses })}
                            <div
                              aria-hidden="true"
                              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-admin-line"
                            >
                              <div
                                className="h-full bg-admin-ink"
                                style={{
                                  width: `${c.maxUses ? Math.min(100, (c.usedCount / c.maxUses) * 100) : 0}%`,
                                }}
                              />
                            </div>
                          </td>
                          <td className={CELL}>
                            <StatusBadge tone={TONE[c.status]}>
                              {tc(`status.${c.status}`)}
                            </StatusBadge>
                          </td>
                          <td className={CELL}>
                            {action ? (
                              <Button
                                type="button"
                                variant="outline"
                                className={cn(
                                  ADMIN_BTN_OUTLINE,
                                  "h-8 px-3 text-[12px] aria-disabled:opacity-50",
                                )}
                                aria-disabled={busy}
                                aria-label={tc(`actionName.${action}`, { code: c.code })}
                                onClick={() => void act(c, action)}
                              >
                                {tc(`action.${action}`)}
                              </Button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {rows.length ? null : (
                <p
                  role={current ? undefined : "status"}
                  className="mt-6 mb-2 text-center text-sm text-admin-muted"
                >
                  {!current ? tc("loading") : all.length ? tc("noMatch") : tc("empty")}
                </p>
              )}
            </section>
            <section aria-labelledby="always-on" className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 id="always-on" className="text-lg font-bold tracking-normal">
                  {tc("always.title")}
                </h2>
                {features.system && role && can(role, "system.manage") ? (
                  <Button
                    asChild
                    variant="outline"
                    className={cn(ADMIN_BTN_OUTLINE, "h-9 px-3.5 text-[13px]")}
                  >
                    <NextLink href="/admin/settings?tab=pricing">{tc("always.edit")}</NextLink>
                  </Button>
                ) : null}
              </div>
              <div className="mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-6 text-[13px] leading-relaxed">
                {always.map(({ key, value, text }) => (
                  <div key={key}>
                    <p className="text-[24px] leading-[1.6] font-bold">{value}</p>
                    <p className="font-semibold">{tc(`always.${key}.label`)}</p>
                    <p className="text-admin-muted">{text}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
          <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-5">
            {formOpen ? (
              <div ref={formRef} className={CARD}>
                <NewCodeForm onSaved={(c) => void saved(c)} onClose={closeForm} />
              </div>
            ) : null}
            <div className={CARD}>
              <CodePriceCheck codes={data?.promoCodes} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
