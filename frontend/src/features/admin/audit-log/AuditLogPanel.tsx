"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useState } from "react";

import { Button } from "@/components/admin/button";
import { buildCsv, downloadCsv } from "@/components/admin/csv";
import { setQuery } from "@/components/admin/query";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getStaffUsers, type AdminUser } from "@/lib/api/client";
import { AUDIT_OBJECT_TYPES, type AuditEntry } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import { controlClass } from "../courses/CourseParts";
import { CARD } from "../settings/parts";
import { getAuditLog, getAuditPage, type AuditFilters } from "./api";
import { actionLabel, changeValue, settingsArea } from "./format";

const PAGE_SIZE = 20;
const BTN = cn("h-9 px-3.5 text-[13px]", ADMIN_BTN_OUTLINE);
const CONTROL = cn(controlClass, "h-9 w-full rounded-[10px] bg-white px-3 text-[13px] sm:w-auto");
const LABEL =
  "grid w-full grid-cols-[2.5rem_1fr] items-center gap-2 text-[12px] font-semibold whitespace-nowrap text-admin-muted sm:flex sm:w-auto";
const HEAD = "border-b border-admin-border px-2 py-2.5 text-left font-bold";
const CELL = "border-b border-admin-line px-2 py-3 align-middle";

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Phnom_Penh",
    ...options,
  });
  return (iso: string) => formatter.format(new Date(iso));
};
const shortWhen = format({});
const fullWhen = format({ year: "numeric" });

export function AuditLogPanel() {
  const t = useTranslations("Admin");
  const tLog = useTranslations("Admin.auditLog");
  const [data, setData] = useState<
    { query: string; entries: AuditEntry[]; total: number } | "error" | null
  >(null);
  const [attempt, setAttempt] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"busy" | "failed" | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const params = useSearchParams();
  const page = Math.max(1, Math.trunc(Number(params.get("page"))) || 1);
  const value = (key: string) => params.get(key) ?? "";
  const filters: AuditFilters = {
    actorId: value("actorId"),
    objectType: value("objectType"),
    from: value("from"),
    to: value("to"),
  };
  const filtered = Object.values(filters).some(Boolean);
  // One string, so the effect runs only when a value changes.
  const query = JSON.stringify({ filters, page });

  // Without the names the other filters still work, so a failure shows nothing.
  useEffect(() => {
    let active = true;
    getStaffUsers().then(
      (body) => active && setUsers(body.users),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const wanted = JSON.parse(query) as { filters: AuditFilters; page: number };
    getAuditPage(wanted.filters, wanted.page, PAGE_SIZE).then(
      (body) => {
        if (!active) return;
        const last = Math.max(1, Math.ceil(body.total / PAGE_SIZE));
        // A shared link can point past the end of the log.
        if (wanted.page > last) setQuery({ tab: "audit", page: String(last) });
        else setData({ query, ...body });
      },
      (e) => active && errorStatus(e) !== 401 && setData("error"),
    );
    return () => {
      active = false;
    };
  }, [query, attempt]);

  const loaded = data && data !== "error" ? data : null;
  // The old rows stay, dimmed, until the answer for the new filters or page arrives.
  const waiting = loaded !== null && loaded.query !== query;
  // A saved link can name an account that was removed; never show that as "All users".
  const unknownUser = filters.actorId && !users.some((u) => u.id === filters.actorId);
  const total = loaded?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const who = (entry: AuditEntry) => entry.actor?.name ?? tLog("system");
  const record = (entry: AuditEntry) =>
    entry.objectType === "settings"
      ? tLog(`areas.${settingsArea(entry)}`)
      : entry.objectType === "plan_price" || entry.objectType === "pass_price"
        ? tLog("areas.pricing")
        : entry.objectId;
  const action = (entry: AuditEntry) => {
    const [first] = entry.changes;
    if (entry.action === "settings.updated") {
      if (entry.changes.length === 1 && first.field === "earlyBirdPercent")
        return tLog("earlyBird", { percent: Number(first.to) });
      return tLog(`settingsChanged.${settingsArea(entry)}`);
    }
    if (
      entry.action === "user.created" &&
      typeof first?.to === "string" &&
      t.has(`roles.${first.to}` as "roles.admin")
    )
      return tLog("userAdded", { role: t(`roles.${first.to}` as "roles.admin") });
    const key = `actions.${entry.action.replace(/\./g, "_")}` as "actions.payment_approved";
    return tLog.has(key) ? tLog(key) : actionLabel(entry.action);
  };

  const writeCsv = (list: AuditEntry[]) =>
    downloadCsv(
      "audit-log.csv",
      buildCsv(
        [
          tLog("columns.when"),
          tLog("columns.who"),
          tLog("role"),
          tLog("columns.action"),
          tLog("type"),
          tLog("columns.record"),
          tLog("changes"),
          tLog("reason"),
        ],
        list.map((e) => [
          fullWhen(e.at),
          who(e),
          e.actor ? t(`roles.${e.actor.role}`) : "",
          action(e),
          tLog(`types.${e.objectType}`),
          e.objectId,
          e.changes
            .map(
              (c) => `${c.field}: ${changeValue(c.from, c.field)} -> ${changeValue(c.to, c.field)}`,
            )
            .join("; "),
          e.reason,
        ]),
      ),
    );

  async function exportCsv() {
    setExporting("busy");
    try {
      writeCsv(await getAuditLog(filters));
      setExporting(null);
    } catch (e) {
      setExporting(errorStatus(e) === 401 ? null : "failed");
    }
  }

  return (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg/[normal] font-bold">{tLog("title")}</h2>
        <Button
          type="button"
          variant="outline"
          className={BTN}
          disabled={!total || waiting || exporting === "busy"}
          onClick={() => void exportCsv()}
        >
          {exporting === "busy" ? tLog("exporting") : tLog("export")}
        </Button>
      </div>
      <fieldset className="mt-3 flex flex-wrap items-center gap-2">
        <legend className="sr-only">{tLog("filters.legend")}</legend>
        <label className={LABEL}>
          {tLog("filters.user")}
          <select
            className={CONTROL}
            value={filters.actorId}
            onChange={(e) => setQuery({ actorId: e.target.value })}
          >
            <option value="">{tLog("filters.allUsers")}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
            {unknownUser ? (
              <option value={filters.actorId}>
                {loaded?.entries.find((e) => e.actor?.id === filters.actorId)?.actor?.name ??
                  filters.actorId}
              </option>
            ) : null}
          </select>
        </label>
        <label className={LABEL}>
          {tLog("filters.type")}
          <select
            className={CONTROL}
            value={filters.objectType}
            onChange={(e) => setQuery({ objectType: e.target.value })}
          >
            <option value="">{tLog("filters.allTypes")}</option>
            {AUDIT_OBJECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {tLog(`types.${type}`)}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {tLog("filters.from")}
          <input
            type="date"
            className={CONTROL}
            value={filters.from}
            max={filters.to || undefined}
            onChange={(e) => setQuery({ from: e.target.value })}
          />
        </label>
        <label className={LABEL}>
          {tLog("filters.to")}
          <input
            type="date"
            className={CONTROL}
            value={filters.to}
            min={filters.from || undefined}
            onChange={(e) => setQuery({ to: e.target.value })}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          className={BTN}
          disabled={!filtered}
          onClick={() => setQuery({ actorId: "", objectType: "", from: "", to: "" })}
        >
          {tLog("filters.clear")}
        </Button>
      </fieldset>
      {exporting === "failed" ? (
        <p role="alert" className="mt-2 text-[13px] font-semibold text-destructive">
          {tLog("exportError")}
        </p>
      ) : null}

      {data === null || (waiting && total === 0) ? (
        <p role="status" className="mt-4 text-sm text-admin-muted">
          {tLog("loading")}
        </p>
      ) : data === "error" ? (
        <div role="alert" className="mt-4">
          <p className="text-sm font-semibold text-destructive">{tLog("loadError")}</p>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-3", BTN)}
            onClick={() => {
              setData(null);
              setAttempt((n) => n + 1);
            }}
          >
            {tLog("retry")}
          </Button>
        </div>
      ) : data.entries.length === 0 ? (
        <p className="mt-4 text-sm text-admin-muted">
          {tLog(filtered ? "emptyFiltered" : "empty")}
        </p>
      ) : (
        <div
          className={cn(
            "relative mt-3 overflow-x-auto outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20",
            waiting && "opacity-60",
          )}
          tabIndex={0}
          role="region"
          aria-label={tLog("title")}
          aria-busy={waiting}
        >
          <table className="w-full min-w-[640px] border-collapse text-[13px]">
            <caption className="sr-only">{tLog("caption")}</caption>
            <thead className="text-[11px] tracking-[0.8px] text-admin-muted uppercase">
              <tr>
                {(["when", "who", "action", "record"] as const).map((key) => (
                  <th key={key} scope="col" className={HEAD}>
                    {tLog(`columns.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.entries.map((entry) => {
                const open = openId === entry.id;
                return (
                  <Fragment key={entry.id}>
                    {/* The button in the first cell is the keyboard way to do the same. */}
                    <tr
                      className="cursor-pointer hover:bg-admin-soft"
                      onClick={() => setOpenId(open ? null : entry.id)}
                    >
                      <td className={cn(CELL, "whitespace-nowrap text-admin-muted")}>
                        <button
                          type="button"
                          aria-expanded={open}
                          className="cursor-pointer rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
                        >
                          {shortWhen(entry.at)}
                        </button>
                      </td>
                      <td className={CELL}>{who(entry)}</td>
                      <td className={CELL}>{action(entry)}</td>
                      <td className={cn(CELL, "font-mono font-bold")}>{record(entry)}</td>
                    </tr>
                    {open ? (
                      <tr className="bg-admin-soft">
                        <td colSpan={4} className={CELL}>
                          <p className="text-[12px] text-admin-muted">
                            {[
                              fullWhen(entry.at),
                              entry.actor ? t(`roles.${entry.actor.role}`) : null,
                              `${tLog(`types.${entry.objectType}`)} ${entry.objectId}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {entry.changes.length === 0 ? (
                            <p className="mt-1">{tLog("noChanges")}</p>
                          ) : (
                            <ul className="mt-1">
                              {entry.changes.map((change) => (
                                <li key={change.field} className="mt-1 break-all">
                                  <span className="font-mono text-[12px]">{change.field}</span>:{" "}
                                  {tLog("fromTo", {
                                    from: changeValue(change.from, change.field),
                                    to: changeValue(change.to, change.field),
                                  })}
                                </li>
                              ))}
                            </ul>
                          )}
                          {entry.reason ? (
                            <p className="mt-1">
                              {tLog("reason")}: {entry.reason}
                            </p>
                          ) : null}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[12px] text-admin-muted">{tLog("readOnly")}</p>
        {pages > 1 ? (
          <nav aria-label={tLog("pages")} className="flex items-center gap-2 text-[12px]">
            <Button
              type="button"
              variant="outline"
              className={BTN}
              disabled={page === 1}
              onClick={() => setQuery({ tab: "audit", page: String(page - 1) })}
            >
              {tLog("previous")}
            </Button>
            <span>{tLog("pageOf", { page, pages })}</span>
            <Button
              type="button"
              variant="outline"
              className={BTN}
              disabled={page === pages}
              onClick={() => setQuery({ tab: "audit", page: String(page + 1) })}
            >
              {tLog("next")}
            </Button>
          </nav>
        ) : null}
      </div>
    </section>
  );
}
