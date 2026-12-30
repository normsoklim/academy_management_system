"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  DetailRow,
  FilterPill,
} from "../components/AdminPage";
import { SearchBox } from "../components/SearchBox";
import { useLoad } from "../payments/useLoad";
import {
  ACCESS_STATUSES,
  EXTEND_DAYS,
  extendAccess,
  getCourseAccess,
  removeAccess,
  type AccessStatus,
  type CourseAccess,
} from "./api";
import { GiveAccessDialog } from "./GiveAccessDialog";
import { reasonSchema, type ReasonInput } from "./schema";

type Notice = { failed: boolean; text: string };

const TONE: Record<AccessStatus, StatusTone> = {
  active: "success",
  waiting: "warning",
  ended: "neutral",
  removed: "danger",
};
const COLUMNS = ["student", "watch", "until", "status", "open"] as const;

function useUntil() {
  const t = useTranslations("Admin.courseAccess");
  return (a: CourseAccess) =>
    a.until
      ? formatCourseDate(a.until)
      : a.status === "waiting"
        ? t("notOpen")
        : a.status === "active"
          ? t("noEnd")
          : "-";
}

// P3.0-07l: who may watch what, and until when. Every date and permission comes from the API.
export function AccessScreen() {
  const tNav = useTranslations("Admin.nav");
  const t = useTranslations("Admin.courseAccess");
  const until = useUntil();
  const params = useSearchParams();
  const search = params.get("q") ?? "";
  const status = ACCESS_STATUSES.find((s) => s === params.get("status"));
  const openId = params.get("open") ?? "";
  const { data, error, retry, refresh, set } = useLoad("access", getCourseAccess);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [giving, setGiving] = useState(false);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const selected = data?.find((a) => a.id === openId);
  const shownId = selected?.id;

  useEffect(() => {
    if (shownId) headingRef.current?.focus();
  }, [shownId]);
  useEffect(() => {
    noticeRef.current?.focus();
  }, [notice]);

  const needle = search.trim().toLowerCase();
  // shortcut: every match is on one page; add paging when access rows reach a few hundred.
  const found = (data ?? []).filter((a) =>
    `${a.studentName} ${a.studentId}`.toLowerCase().includes(needle),
  );
  const rows = found.filter((a) => !status || a.status === status);

  function close() {
    const opener = document.getElementById(`manage-${openId}`);
    setQuery({ open: "" });
    // The row may be filtered out after a change.
    (opener ?? document.querySelector<HTMLElement>("[data-access-filter] button"))?.focus();
  }

  const message = (text: string) => (
    <tr>
      <td colSpan={COLUMNS.length} className="px-4 py-12 text-center text-admin-muted">
        {text}
      </td>
    </tr>
  );

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={tNav("course-access")}
        subtitle={t("subtitle")}
        actions={
          <>
            <SearchBox
              value={search}
              onSearch={(q) => setQuery({ q })}
              label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
            />
            <Button
              type="button"
              className={cn("h-11", ADMIN_BTN_PRIMARY)}
              onClick={() => setGiving(true)}
            >
              {t("give.open")}
            </Button>
          </>
        }
      />
      {notice ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role={notice.failed ? "alert" : "status"}
          className={cn(
            "scroll-mt-20 rounded-md px-4 py-3 text-sm font-semibold break-words outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25",
            notice.failed
              ? "border border-destructive bg-destructive/10 text-destructive"
              : "bg-status-open-soft text-status-open",
          )}
        >
          {notice.text}
        </p>
      ) : null}

      {error !== undefined ? (
        <div role="alert" className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{t("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm text-admin-muted">{t("loadErrorText")}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5 h-11", ADMIN_BTN_OUTLINE)}
            onClick={retry}
          >
            <RefreshCwIcon aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      ) : (
        <>
          <div
            role="group"
            aria-label={t("filter")}
            data-access-filter
            className="flex flex-wrap gap-1.5 [&>button]:h-11"
          >
            {([undefined, ...ACCESS_STATUSES] as const).map((key) => (
              <FilterPill
                key={key ?? "all"}
                active={status === key}
                count={data ? found.filter((a) => !key || a.status === key).length : undefined}
                onClick={() => setQuery({ status: key ?? "" })}
              >
                {t(key ? `status.${key}` : "all")}
              </FilterPill>
            ))}
          </div>
          <div
            className={cn(
              "grid items-start gap-5",
              selected && "min-[1280px]:grid-cols-[minmax(0,1fr)_320px]",
            )}
          >
            <div className={cn(ADMIN_PANEL, "relative min-w-0 overflow-x-auto")}>
              <table className="w-full min-w-[620px] border-collapse text-left text-[13px]">
                <caption className="sr-only">{t("caption")}</caption>
                <thead>
                  <tr className="text-[11px] tracking-[0.07em] text-admin-muted uppercase">
                    {COLUMNS.map((column) => (
                      <th
                        key={column}
                        scope="col"
                        className="border-b border-admin-border px-4 py-3 font-bold"
                      >
                        <span className={cn(column === "open" && "sr-only")}>
                          {t(`columns.${column}`)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!data
                    ? message(t("loading"))
                    : rows.length === 0
                      ? message(t(needle || status ? "emptyFiltered" : "empty"))
                      : rows.map((a) => (
                          <tr
                            key={a.id}
                            className={cn(
                              "border-b border-admin-line last:border-0 [&>*]:px-4 [&>*]:py-2",
                              a.id === openId && "bg-admin-soft",
                            )}
                          >
                            <th scope="row" className="font-normal">
                              <span className="block font-bold">{a.studentName}</span>
                              <span className="font-mono text-[12px] whitespace-nowrap text-admin-muted">
                                {a.studentId}
                              </span>
                            </th>
                            <td>{a.title}</td>
                            <td className="whitespace-nowrap">{until(a)}</td>
                            <td>
                              <StatusBadge tone={TONE[a.status]}>
                                {t(`status.${a.status}`)}
                              </StatusBadge>
                            </td>
                            <td className="text-right">
                              <button
                                type="button"
                                id={`manage-${a.id}`}
                                aria-label={t("manageLabel", {
                                  name: a.studentName,
                                  title: a.title,
                                })}
                                aria-current={a.id === openId ? "true" : undefined}
                                onClick={() => {
                                  setNotice(null);
                                  setQuery({ open: a.id });
                                  if (a.id === openId) headingRef.current?.focus();
                                }}
                                className="min-h-11 cursor-pointer rounded-sm font-bold underline outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
                              >
                                {t("manage")}
                              </button>
                            </td>
                          </tr>
                        ))}
                </tbody>
              </table>
            </div>
            {selected ? (
              <AccessPanel
                key={selected.id}
                access={selected}
                headingRef={headingRef}
                noticeRef={noticeRef}
                onClose={close}
                onNotice={setNotice}
                onChanged={(next) => set((all) => all.map((a) => (a.id === next.id ? next : a)))}
                onStale={refresh}
              />
            ) : null}
          </div>
        </>
      )}
      {giving ? (
        <GiveAccessDialog
          noticeRef={noticeRef}
          onClose={() => setGiving(false)}
          onGiven={(access) => {
            set((all) => [access, ...all]);
            setNotice({
              failed: false,
              text: t(access.until ? "give.doneUntil" : "give.done", {
                name: access.studentName,
                title: access.title,
                date: formatCourseDate(access.until ?? ""),
              }),
            });
          }}
        />
      ) : null}
    </section>
  );
}

function AccessPanel({
  access,
  headingRef,
  noticeRef,
  onClose,
  onNotice,
  onChanged,
  onStale,
}: {
  access: CourseAccess;
  headingRef: RefObject<HTMLHeadingElement | null>;
  noticeRef: RefObject<HTMLParagraphElement | null>;
  onClose: () => void;
  onNotice: (notice: Notice | null) => void;
  onChanged: (access: CourseAccess) => void;
  onStale: () => void;
}) {
  const t = useTranslations("Admin.courseAccess");
  const tMethod = useTranslations("Admin.payments.method");
  const until = useUntil();
  const [confirming, setConfirming] = useState<string | null>(null);
  const done = useRef(false);
  const removeRef = useRef<HTMLButtonElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ReasonInput>({
    resolver: zodResolver(reasonSchema),
    defaultValues: { reason: "" },
  });
  const reasonError = errors.reason?.message as "reasonRequired" | "reasonTooLong" | undefined;
  const [removing, setRemoving] = useState(false);
  const saving = isSubmitting || removing;
  const who = { name: access.studentName, title: access.title };

  async function save(action: "extended" | "removed", reason: string) {
    onNotice(null);
    try {
      const call = action === "extended" ? extendAccess : removeAccess;
      const { access: next } = await call(access.id, reason);
      reset();
      onChanged(next);
      onNotice({
        failed: false,
        text: t(action, { ...who, date: formatCourseDate(next.until ?? "") }),
      });
    } catch (e) {
      if (errorStatus(e) === 401) return;
      const field =
        e instanceof ApiError
          ? (e.body as { errors?: { reason?: string } } | null)?.errors?.reason
          : undefined;
      if (field) return setError("reason", { message: field });
      const status = errorStatus(e);
      const key =
        status === 409 || status === 404 ? "changed" : status === 403 ? "forbidden" : "generic";
      onNotice({ failed: true, text: t(`errors.${key}`) });
      // Also after a lost answer: the change may have been saved.
      onStale();
    }
  }

  async function confirmRemove() {
    if (removing || confirming === null) return;
    setRemoving(true);
    await save("removed", confirming);
    done.current = true;
    setRemoving(false);
    setConfirming(null);
  }

  return (
    <aside aria-labelledby="access-panel" className={cn(ADMIN_PANEL, "min-w-0 p-6")}>
      <div className="flex items-start justify-between gap-3">
        <h2
          id="access-panel"
          ref={headingRef}
          tabIndex={-1}
          className="scroll-mt-20 rounded-sm text-xl leading-snug font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
        >
          {access.studentName}
        </h2>
        <Button
          type="button"
          variant="outline"
          className={cn("h-11 shrink-0", ADMIN_BTN_OUTLINE)}
          onClick={onClose}
        >
          {t("panel.close")}
        </Button>
      </div>
      <p className="mt-1 text-sm text-admin-muted">{access.title}</p>
      <dl className="mt-4">
        <DetailRow label={t("panel.status")} strong>
          {t(`status.${access.status}`)}
        </DetailRow>
        <DetailRow label={t("panel.until")}>{until(access)}</DetailRow>
        <DetailRow label={t("panel.paidBy")}>
          {access.paidBy ? tMethod(access.paidBy) : t("panel.granted")}
        </DetailRow>
      </dl>
      {access.status === "waiting" ? (
        <p className="border-t border-admin-line pt-4 text-sm leading-relaxed">
          {t("panel.waiting")}
        </p>
      ) : null}
      {access.canExtend || access.canRemove ? (
        <form
          noValidate
          // Enter in the field does nothing by itself: each button says what it does.
          onSubmit={(e) => e.preventDefault()}
          className="grid gap-3 border-t border-admin-line pt-4"
        >
          <FormField
            label={t("panel.reason")}
            error={reasonError ? t(`errors.${reasonError}`) : undefined}
            required
          >
            <Input {...register("reason")} placeholder={t("panel.reasonPlaceholder")} />
          </FormField>
          {access.canExtend ? (
            <Button
              type="button"
              className={cn("h-11", ADMIN_BTN_PRIMARY)}
              disabled={saving}
              onClick={handleSubmit(({ reason }) => save("extended", reason))}
            >
              {isSubmitting ? t("panel.saving") : t("panel.extend", { days: EXTEND_DAYS })}
            </Button>
          ) : null}
          {access.canRemove ? (
            <Button
              ref={removeRef}
              type="button"
              variant="outline"
              className={cn("h-11 text-destructive", ADMIN_BTN_OUTLINE)}
              disabled={saving}
              onClick={handleSubmit(({ reason }) => setConfirming(reason))}
            >
              {t("panel.remove")}
            </Button>
          ) : null}
        </form>
      ) : null}
      <Dialog
        open={confirming !== null}
        onOpenChange={(next) => {
          if (!next && !removing) setConfirming(null);
        }}
      >
        <DialogContent
          closeLabel={t("confirm.close")}
          onCloseAutoFocus={(event) => {
            // Opened from state, not a DialogTrigger, so focus is put back here.
            event.preventDefault();
            (done.current ? noticeRef.current : removeRef.current)?.focus();
            done.current = false;
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("confirm.title")}</DialogTitle>
            <DialogDescription>{t("confirm.description", who)}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="cancel"
              className="h-11"
              disabled={removing}
              onClick={() => setConfirming(null)}
              autoFocus
            >
              {t("confirm.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11"
              disabled={removing}
              onClick={() => void confirmRemove()}
            >
              {removing ? t("panel.saving") : t("confirm.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  );
}
