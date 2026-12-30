"use client";

import { AlertTriangleIcon, CheckCircle2Icon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { canEditCourse } from "@/features/admin/courses/permissions";
import { courseRequestSchema } from "@/features/admin/courses/schema";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import {
  getAdminCourse,
  getAdminCourses,
  getAdminTrainers,
  trainerName,
  updateAdminCourse,
  type AdminCourse,
  type AdminTrainer,
} from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
} from "../components/AdminPage";
import { TrainerAccess, useTrainerAccounts } from "./TrainerAccess";
import { TrainerAvatar } from "./TrainerAvatar";
import { useDeleted } from "../components/deletedNotice";

type LoadState =
  { status: "loading" } | { status: "error" } | { status: "ready"; trainers: AdminTrainer[] };

const columnHelper = adminTable.createAppColumnHelper<AdminTrainer>();

// T5.5: trainer list for Admins and Coordinators (GET /api/admin/trainers).
export function TrainersScreen() {
  const t = useTranslations("Admin");
  const tTrainers = useTranslations("Admin.trainers");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [attempt, setAttempt] = useState(0);
  const deleted = useDeleted("trainers");
  const logins = useTrainerAccounts();

  useEffect(() => {
    let active = true;
    Promise.all([getAdminTrainers(), getAdminCourses()]).then(
      ([{ trainers }, { courses }]) => {
        if (!active) return;
        const now = Date.now();
        setCourses(
          (courses ?? []).filter((c) => c.status !== "archived" && Date.parse(c.endsAt) >= now),
        );
        setState({ status: "ready", trainers: trainers ?? [] });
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

  const trainers = useMemo(() => (state.status === "ready" ? (state.trainers ?? []) : []), [state]);
  const assigned = courses.filter((c) => c.trainerId).length;

  // Cards replace the table body; the columns still drive search and the loading and empty rows.
  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("firstName", { header: tTrainers("columns.firstName") }),
        columnHelper.accessor("lastName", { header: tTrainers("columns.lastName") }),
        columnHelper.accessor("id", { header: tTrainers("columns.id") }),
        columnHelper.accessor("category", { header: tTrainers("columns.category") }),
        columnHelper.accessor("role", { header: tTrainers("columns.role") }),
      ]),
    [tTrainers],
  );

  const csvColumns = useMemo<CsvColumn<AdminTrainer>[]>(
    () => [
      { header: tTrainers("columns.id"), value: (tr) => tr.id },
      { header: tTrainers("columns.firstName"), value: (tr) => tr.firstName },
      { header: tTrainers("columns.lastName"), value: (tr) => tr.lastName },
      { header: tTrainers("columns.category"), value: (tr) => tr.category },
      { header: tTrainers("columns.role"), value: (tr) => tr.role },
    ],
    [tTrainers],
  );

  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.trainers")}
        subtitle={t("sections.trainers")}
        actions={
          <>
            {controls}
            <Button asChild className={ADMIN_BTN_PRIMARY}>
              <NextLink href="/admin/trainers/new">{tTrainers("add")}</NextLink>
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
          {tTrainers("deleted", deleted)}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <AdminStatCard
          label={tTrainers("stats.total")}
          value={state.status !== "ready" ? "—" : trainers.length}
          hint={tTrainers("stats.totalHint")}
        />
        <AdminStatCard
          label={tTrainers("stats.assigned")}
          value={state.status !== "ready" ? "—" : assigned}
          hint={tTrainers("stats.assignedHint")}
        />
        <AdminStatCard
          label={tTrainers("stats.unassigned")}
          value={state.status !== "ready" ? "—" : courses.length - assigned}
          hint={tTrainers("stats.unassignedHint")}
          tone="warn"
        />
      </div>
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      {state.status === "error" ? header() : null}
      {state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h2 className="text-lg font-bold">{tTrainers("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tTrainers("loadErrorText")}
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
            {tTrainers("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          header={header}
          renderCard={(trainer) => (
            <TrainerCard
              trainer={trainer}
              courses={courses.filter((c) => c.trainerId === trainer.id)}
              logins={logins}
            />
          )}
          aside={
            <NeedsTrainer
              courses={courses.filter((c) => !c.trainerId)}
              trainers={trainers}
              onAssigned={(updated) =>
                setCourses((all) => all.map((c) => (c.id === updated.id ? updated : c)))
              }
            />
          }
          data={trainers}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tTrainers("caption")}
          searchPlaceholder={tTrainers("searchPlaceholder")}
          emptyMessage={tTrainers("empty")}
          exportFilename="trainers.csv"
          getRowId={(trainer) => trainer.id}
        />
      )}
    </section>
  );
}

function TrainerCard({
  trainer,
  courses,
  logins,
}: {
  trainer: AdminTrainer;
  courses: AdminCourse[];
  logins: ReturnType<typeof useTrainerAccounts>;
}) {
  const tTrainers = useTranslations("Admin.trainers");
  const style = CATEGORY_STYLE[trainer.category];
  return (
    <article className={cn(ADMIN_PANEL, "flex h-full flex-col px-6 py-5")}>
      <div className="flex items-center gap-3.5">
        <TrainerAvatar
          trainer={{ name: trainerName(trainer), photoUrl: trainer.photoUrl }}
          className={cn("size-13 rounded-lg text-[17px]", style.soft, style.text)}
        />
        <div className="min-w-0">
          <h2 className="text-[17px] leading-snug font-bold">{trainerName(trainer)}</h2>
          <p className="mt-0.5 font-mono text-[11px] text-admin-muted">{trainer.id}</p>
        </div>
        <span
          className={cn(
            "ml-auto rounded-full px-2.5 py-1 text-[11px] leading-none font-bold",
            style.soft,
            style.text,
          )}
        >
          {trainer.category}
        </span>
      </div>
      <p className="mt-3.5 text-[13px] leading-relaxed text-[#4c4944]">{trainer.expertise}</p>
      {courses.length > 0 ? (
        <ul aria-label={tTrainers("card.courses")} className="mt-3 flex flex-wrap gap-1.5">
          {courses.map((c) => (
            <li key={c.id}>
              <NextLink
                href={`/admin/courses/${encodeURIComponent(c.id)}`}
                className={cn(
                  "block rounded-sm bg-admin-soft px-2 py-1 font-mono text-[11px] font-bold hover:underline",
                  CATEGORY_STYLE[c.category].text,
                )}
              >
                {c.code}
              </NextLink>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-auto pt-3.5">
        {logins.enabled && (
          <div className="border-t border-admin-line py-3">
            <TrainerAccess
              trainer={{ id: trainer.id, name: trainerName(trainer) }}
              logins={logins}
            />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-admin-line pt-3 text-[12px] font-bold text-admin-brand">
          <NextLink
            href={`/admin/trainers/${encodeURIComponent(trainer.id)}`}
            aria-label={tTrainers("openLabel", { name: trainerName(trainer) })}
            className="hover:underline"
          >
            {tTrainers("card.edit")}
          </NextLink>
          <NextLink
            href={`/en/trainers/${encodeURIComponent(trainer.id)}`}
            className="hover:underline"
          >
            {tTrainers("card.publicProfile")}
          </NextLink>
        </div>
      </div>
    </article>
  );
}

function NeedsTrainer({
  courses,
  trainers,
  onAssigned,
}: {
  courses: AdminCourse[];
  trainers: AdminTrainer[];
  onAssigned: (course: AdminCourse) => void;
}) {
  const t = useTranslations("Admin");
  const tTrainers = useTranslations("Admin.trainers");
  const { user } = useSession();
  const [assigned, setAssigned] = useState<AdminCourse | null>(null);
  const assignedTrainer = trainers.find((tr) => tr.id === assigned?.trainerId);
  const statusRef = useRef<HTMLParagraphElement>(null);
  // Next keeps this page mounted after leaving it, so an old message would show on the next visit.
  useEffect(() => () => setAssigned(null), []);
  return (
    <>
      <h2 className="text-lg font-bold">{tTrainers("needs.title")}</h2>
      <p className="mt-1.5 text-[13px] text-admin-muted">
        {courses.length > 0 ? tTrainers("needs.lead") : tTrainers("needs.empty")}
      </p>
      {/* Always mounted, so it can take focus when the assigned course leaves the list. */}
      <p
        ref={statusRef}
        role="status"
        tabIndex={-1}
        className="rounded-md bg-status-open-soft text-[13px] font-semibold text-status-open outline-none not-empty:mt-3.5 not-empty:px-3.5 not-empty:py-3 focus-visible:ring-3 focus-visible:ring-admin-ink/25"
      >
        {assigned &&
          tTrainers("needs.assigned", {
            name: assignedTrainer ? trainerName(assignedTrainer) : assigned.trainerId!,
            code: assigned.code,
          })}
      </p>
      <ul className="mt-3.5 flex flex-col gap-2.5">
        {courses.map((c) => (
          <li key={c.id} className="rounded-md border border-admin-border px-3.5 py-3">
            <p className="flex justify-between gap-2.5 text-[12px]">
              <NextLink
                href={`/admin/courses/${encodeURIComponent(c.id)}`}
                className={cn(
                  "font-mono font-bold hover:underline",
                  CATEGORY_STYLE[c.category].text,
                )}
              >
                {c.code}
              </NextLink>
              <span className="text-admin-muted">{formatCourseDate(c.startsAt)}</span>
            </p>
            <p className="mt-1 text-[13px] font-semibold">{c.title}</p>
            {user && canEditCourse(user.role, c.status) ? (
              <AssignTrainer
                course={c}
                trainers={trainers}
                onAssigned={(updated, moveFocus) => {
                  setAssigned(updated);
                  onAssigned(updated);
                  if (moveFocus) statusRef.current?.focus();
                }}
              />
            ) : (
              <p className="mt-1.5 text-[12px] leading-relaxed text-admin-muted">
                {t("courses.editor.readOnly.coordinatorPublished")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Saves the chosen trainer straight away, without opening the full course form. */
function AssignTrainer({
  course,
  trainers,
  onAssigned,
}: {
  course: AdminCourse;
  trainers: AdminTrainer[];
  /** `moveFocus` is false when staff have already moved on to something else. */
  onAssigned: (course: AdminCourse, moveFocus: boolean) => void;
}) {
  const tTrainers = useTranslations("Admin.trainers");
  const formRef = useRef<HTMLFormElement>(null);
  const errorId = useId();
  const [trainerId, setTrainerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  // Leaving the page drops an unsaved choice: that trainer may be gone on the next visit.
  useEffect(
    () => () => {
      setTrainerId("");
      setFailed(false);
    },
    [],
  );

  async function assign() {
    setFailed(false);
    setSaving(true);
    try {
      // PATCH replaces the whole course, so start from the saved one and not this page's copy.
      const { course: saved } = await getAdminCourse(course.id);
      const updated = saved.trainerId
        ? saved // Someone else assigned a trainer first; show theirs.
        : (await updateAdminCourse(course.id, courseRequestSchema.parse({ ...saved, trainerId })))
            .course;
      const active = document.activeElement;
      onAssigned(updated, active === document.body || Boolean(formRef.current?.contains(active)));
    } catch (e) {
      // A 401 is already redirecting to login from apiFetch.
      if (errorStatus(e) !== 401) setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      ref={formRef}
      className="mt-2.5 flex flex-col items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void assign();
      }}
    >
      <select
        aria-label={tTrainers("needs.selectLabel", { code: course.code })}
        aria-describedby={failed ? errorId : undefined}
        className={cn(controlClass, "text-[13px]")}
        value={trainerId}
        disabled={saving}
        onChange={(e) => setTrainerId(e.target.value)}
      >
        <option value="">{tTrainers("needs.choose")}</option>
        {trainers.map((tr) => (
          <option key={tr.id} value={tr.id}>
            {trainerName(tr)} · {tr.category}
          </option>
        ))}
      </select>
      <Button
        type="submit"
        size="sm"
        className={ADMIN_BTN_PRIMARY}
        disabled={!trainerId || saving}
        aria-label={saving ? undefined : tTrainers("needs.assignLabel", { code: course.code })}
      >
        {saving ? tTrainers("needs.assigning") : tTrainers("needs.assign")}
      </Button>
      {failed && (
        <p id={errorId} role="alert" className="text-[13px] font-semibold text-destructive">
          {tTrainers("needs.error")}
        </p>
      )}
    </form>
  );
}
