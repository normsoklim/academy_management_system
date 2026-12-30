"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { CATEGORY_STYLE, type CategoryCode } from "@/components/ui/category-badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { saveFile } from "@/lib/api/documents";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import {
  getCandidates,
  getCertificatePdf,
  getCertificateReport,
  getCertificates,
  type AdminCertificate,
  type CertificateCandidate,
  type CertificateReport,
} from "./api";
import { IssueDialogBody, RevokeDialogBody } from "./CertificateDialogs";
import { ReadyList } from "./ReadyList";

type Loaded = {
  certificates: AdminCertificate[];
  candidates: CertificateCandidate[];
  allTime: CertificateReport;
  month: CertificateReport;
};
type Target = { issue: CertificateCandidate[] } | { revoke: AdminCertificate };
type Notice = { kind: "issued" | "revoked"; numbers: string[] };
type PdfError = { number: string; key: "pdfError" | "pdfNotFound" | "pdfRevoked" };

const CARD = cn(ADMIN_PANEL, "min-w-0 rounded-[20px] px-6 py-[22px]");
const STATUSES = ["valid", "revoked"] as const;
const COLUMNS = ["number", "student", "course", "issued", "status", "actions"] as const;
const rowButton =
  "cursor-pointer rounded-sm font-bold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-admin-ink/20 aria-disabled:cursor-wait aria-disabled:opacity-60";

const categoryText = (courseCode: string) =>
  CATEGORY_STYLE[courseCode.match(/^[A-Z]+/)?.[0] as CategoryCode]?.text;

/** Today in Phnom Penh as YYYY-MM-DD. */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format();

// P2.5-06 to P2.5-14: issue, revoke and track certificates. Coordinators are read-only.
export function CertificatesScreen() {
  const t = useTranslations("Admin");
  const tCert = useTranslations("Admin.certificates");
  const { user } = useSession();
  const canManage = Boolean(user && can(user.role, "certificates.manage"));
  const params = useSearchParams();
  const search = params.get("q") ?? "";
  const status = STATUSES.find((s) => s === params.get("status"));
  // Undefined until the first load works; a later failed reload keeps the old rows.
  const [data, setData] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // The target stays set while the dialog fades out, so its content does not vanish first.
  const [target, setTarget] = useState<Target>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pdfFailed, setPdfFailed] = useState<PdfError | null>(null);
  const [downloading, setDownloading] = useState("");
  const busy = useRef(false);
  const done = useRef(false);
  const opener = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const readyRef = useRef<HTMLHeadingElement>(null);
  const pdfErrorRef = useRef<HTMLParagraphElement>(null);

  // A stale row is gone after the reload, so focus goes to the message.
  useEffect(() => {
    if (pdfFailed?.key === "pdfNotFound") pdfErrorRef.current?.focus();
  }, [pdfFailed]);

  useEffect(() => {
    let active = true;
    const day = today();
    Promise.all([
      getCertificates(),
      getCandidates(),
      getCertificateReport(),
      getCertificateReport({ from: `${day.slice(0, 7)}-01`, to: day }),
    ]).then(
      ([certificates, candidates, allTime, month]) => {
        if (!active) return;
        setData({ certificates, candidates, allTime, month });
        setFailed(false);
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const reload = () => setAttempt((n) => n + 1);
  const retry = () => {
    setFailed(false);
    reload();
  };
  const needle = search.trim().toLowerCase();
  // shortcut: every match is on one page; add paging when certificates reach a few hundred.
  const found = (data?.certificates ?? []).filter((c) =>
    [c.number, c.studentName, c.studentId, c.reference, c.courseCode]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
  const rows = found.filter((c) => !status || c.status === status);
  const codes = [...new Set(data?.candidates.map((c) => c.courseCode))].join(", ");

  function openDialog(next: Target, from: HTMLElement) {
    opener.current = from;
    done.current = false;
    setTarget(next);
    setDialogOpen(true);
  }

  function finish(next: Notice) {
    done.current = true;
    setNotice(next);
    setDialogOpen(false);
    reload();
  }

  async function download(number: string) {
    setPdfFailed(null);
    setDownloading(number);
    try {
      saveFile(await getCertificatePdf(number), `${number}.pdf`);
    } catch (e) {
      if (errorStatus(e) === 401) return;
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : "";
      const key =
        code === "certificate_not_found"
          ? "pdfNotFound"
          : code === "certificate_revoked"
            ? "pdfRevoked"
            : "pdfError";
      setPdfFailed({ number, key });
      if (key === "pdfNotFound") reload();
    } finally {
      setDownloading("");
    }
  }

  const stat = (value: number | undefined) => value ?? (failed ? "-" : "…");
  const message = (text: string) => (
    <tr>
      <td colSpan={COLUMNS.length} className="px-2 py-12 text-center text-admin-muted">
        {text}
      </td>
    </tr>
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.certificates")}
        subtitle={tCert("subtitle")}
        actions={
          <SearchBox
            value={search}
            onSearch={(q) => setQuery({ q })}
            label={tCert("searchLabel")}
            placeholder={tCert("searchPlaceholder")}
          />
        }
      />
      <div className="mt-2 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <AdminStatCard
          label={tCert("stats.issued")}
          value={stat(data?.allTime.summary.issued)}
          hint={tCert("stats.issuedHint")}
        />
        <AdminStatCard
          label={tCert("stats.ready")}
          value={stat(data?.candidates.length)}
          hint={codes ? tCert("stats.readyHint", { codes }) : undefined}
          tone="warn"
        />
        <AdminStatCard
          label={tCert("stats.checks")}
          value={stat(data?.month.summary.lookupsByToken)}
          hint={tCert("stats.checksHint")}
        />
        <AdminStatCard
          label={tCert("stats.revoked")}
          value={stat(data?.allTime.summary.revoked)}
          hint={tCert("stats.revokedHint")}
        />
      </div>
      {notice ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex scroll-mt-20 items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold break-words text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tCert(`${notice.kind}Notice`, {
            count: notice.numbers.length,
            number: notice.numbers.join(", "),
          })}
        </p>
      ) : null}
      {pdfFailed ? (
        <p
          ref={pdfErrorRef}
          tabIndex={-1}
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          {tCert(pdfFailed.key, { number: pdfFailed.number })}
        </p>
      ) : null}

      {failed && data ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          <p>{tCert("refreshError")}</p>
          <Button type="button" variant="outline" className={ADMIN_BTN_OUTLINE} onClick={retry}>
            <RefreshCwIcon aria-hidden="true" />
            {tCert("retry")}
          </Button>
        </div>
      ) : null}

      {failed && !data ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tCert("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tCert("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={retry}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tCert("retry")}
          </Button>
        </div>
      ) : (
        <div className="grid items-start gap-5 min-[1280px]:grid-cols-[minmax(0,389fr)_minmax(0,716fr)]">
          <ReadyList
            className={CARD}
            candidates={data?.candidates}
            canIssue={canManage}
            headingRef={readyRef}
            onIssue={(people, from) => openDialog({ issue: people }, from)}
          />
          <section aria-labelledby="issued-title" className={CARD}>
            <h2 id="issued-title" className="text-lg leading-snug font-bold">
              {tCert("tableTitle")}
            </h2>
            <div role="group" aria-label={tCert("filter")} className="mt-3 flex flex-wrap gap-1.5">
              {([undefined, ...STATUSES] as const).map((key) => (
                <FilterPill
                  key={key ?? "all"}
                  active={status === key}
                  count={data ? found.filter((c) => !key || c.status === key).length : undefined}
                  onClick={() => setQuery({ status: key ?? "" })}
                >
                  {tCert(key ? `status.${key}` : "all")}
                </FilterPill>
              ))}
            </div>
            <div className="relative mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
                <caption className="sr-only">{tCert("tableTitle")}</caption>
                <thead>
                  <tr className="text-[11px] tracking-[0.07em] text-admin-muted uppercase">
                    {COLUMNS.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-admin-border px-2 py-2.5 font-bold"
                      >
                        <span className={cn(column === "actions" && "sr-only")}>
                          {tCert(`columns.${column}`)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!data
                    ? message(tCert("loading"))
                    : rows.length === 0
                      ? message(tCert(needle || status ? "emptyFiltered" : "empty"))
                      : rows.map((c) => (
                          <tr
                            key={c.number}
                            className="border-b border-admin-line [&>td]:px-2 [&>td]:py-3"
                          >
                            <td className="font-mono font-bold whitespace-nowrap">{c.number}</td>
                            <td>{c.studentName}</td>
                            <td
                              title={c.courseTitle}
                              className={cn(
                                "font-mono font-bold whitespace-nowrap",
                                categoryText(c.courseCode),
                              )}
                            >
                              {c.courseCode}
                            </td>
                            <td className="whitespace-nowrap text-admin-muted">
                              {formatCourseDate(c.issuedAt)}
                            </td>
                            <td>
                              <StatusBadge
                                tone={c.status === "valid" ? "success" : "danger"}
                                className="leading-[14px]"
                              >
                                {tCert(`status.${c.status}`)}
                              </StatusBadge>
                            </td>
                            <td className="text-right whitespace-nowrap">
                              <button
                                type="button"
                                className={rowButton}
                                // Not `disabled`, which would drop focus while the file loads.
                                aria-disabled={downloading === c.number}
                                aria-label={tCert("pdfLabel", { number: c.number })}
                                onClick={() => {
                                  if (downloading !== c.number) void download(c.number);
                                }}
                              >
                                {tCert("pdf")}
                              </button>
                              {canManage && c.status === "valid" ? (
                                <button
                                  type="button"
                                  className={cn(rowButton, "ml-3 text-admin-brand")}
                                  aria-label={tCert("revokeLabel", { number: c.number })}
                                  onClick={(e) => openDialog({ revoke: c }, e.currentTarget)}
                                >
                                  {tCert("revoke")}
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3.5 text-[12px] text-admin-muted">{tCert("qrNote")}</p>
          </section>
        </div>
      )}
      <Dialog
        open={dialogOpen}
        onOpenChange={(next) => {
          if (!next && !busy.current) setDialogOpen(false);
        }}
      >
        <DialogContent
          closeLabel={tCert("close")}
          onCloseAutoFocus={(event) => {
            // Opened from state, not a DialogTrigger, so focus is put back here.
            event.preventDefault();
            const target = done.current
              ? noticeRef.current
              : opener.current?.isConnected
                ? opener.current
                : readyRef.current;
            target?.focus();
          }}
        >
          {target && "issue" in target ? (
            <IssueDialogBody
              people={target.issue}
              revoked={
                new Set(
                  (data?.certificates ?? [])
                    .filter((c) => c.status === "revoked")
                    .map((c) => c.reference),
                )
              }
              onBusy={(value) => (busy.current = value)}
              onCancel={() => setDialogOpen(false)}
              onIssued={(all) => finish({ kind: "issued", numbers: all.map((c) => c.number) })}
              onStale={reload}
            />
          ) : target ? (
            <RevokeDialogBody
              certificate={target.revoke}
              onBusy={(value) => (busy.current = value)}
              onCancel={() => setDialogOpen(false)}
              onRevoked={(c) => finish({ kind: "revoked", numbers: [c.number] })}
              onStale={reload}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
