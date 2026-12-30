"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { setQuery } from "@/components/admin/query";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_RED,
  ADMIN_PANEL,
  AdminPageHeader,
} from "../components/AdminPage";
import { useLeaveGuard } from "../components/useLeaveGuard";
import { useLoad } from "../payments/useLoad";
import {
  addFile,
  addVideo,
  getStudioCourse,
  saveDraft,
  submitDraft,
  type StudioCourseDetail,
} from "./api";
import { CompletionTab } from "./editor/CompletionTab";
import { fromCourse, isDirty, toRequest, validate, type Draft } from "./editor/draft";
import type { NewFile } from "./editor/FilesDialog";
import { LessonsTab, type NewVideo } from "./editor/LessonsTab";
import { QuizTab, type QuizAt } from "./editor/QuizTab";
import { SaleTab } from "./editor/SaleTab";
import { videoType } from "./editor/schema";
import { SendDialogBody, type SendError } from "./editor/SendDialog";
import { PublishDialog } from "./PublishDialog";
import { AvailabilityChip } from "./ReviewPanel";

const TABS = ["lessons", "quiz", "completion", "access"] as const;

const bodyOf = (e: unknown) =>
  e instanceof ApiError
    ? (e.body as { code?: string; errors?: Record<string, string> } | null)
    : null;

/** A key of Admin.courseEditor.errors. */
function errorKey(e: unknown): SendError {
  const code = bodyOf(e)?.code;
  if (
    code === "version_conflict" ||
    code === "in_review" ||
    code === "not_ready" ||
    code === "nothing_to_review"
  )
    return code;
  const field = Object.values(bodyOf(e)?.errors ?? {})[0];
  if (field === "videoType" || field === "videoSize") return field;
  if (field === "fileType" || field === "fileSize" || field === "fileLimit") return field;
  if (errorStatus(e) === 400) return "invalid";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

// P3.0-07j: the course studio editor. Edits stay here until "Save changes".
export function CourseEditor({ code }: { code: string }) {
  return <Editor key={code} code={code} />;
}

function Editor({ code }: { code: string }) {
  const t = useTranslations("Admin.courseEditor");
  const router = useRouter();
  const load = useLoad(code, () => getStudioCourse(code));
  const course = load.data?.course;
  const requested = useSearchParams().get("tab");
  const tab = TABS.find((x) => x === requested) ?? "lessons";
  // The version the edits started from, so a newer save by someone else is never overwritten.
  const [edits, setEdits] = useState<{ version: number; draft: Draft } | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [openModule, setOpenModule] = useState<string>();
  const [at, setAt] = useState<QuizAt>({ quizId: "", index: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<SendError>();
  const [notice, setNotice] = useState<
    | "saved"
    | "sent"
    | "sentNew"
    | "videoAdded"
    | "fileAdded"
    | "published"
    | "unpublished"
    | "stale"
  >();
  const [publishing, setPublishing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const running = useRef(false);
  const focusInvalid = useRef(false);
  const sent = useRef(false);
  const sendButton = useRef<HTMLButtonElement>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  const draft = edits?.draft ?? (course ? fromCourse(course) : undefined);
  const dirty = edits !== null;
  const errors = showErrors && draft ? validate(draft) : {};
  useLeaveGuard(dirty, t("leave"));

  useEffect(() => {
    if (!focusInvalid.current) return;
    focusInvalid.current = false;
    document
      .querySelector<HTMLElement>('[data-editor] [aria-invalid="true"], [data-invalid] input')
      ?.focus();
  });

  const processing =
    course?.modules.some((m) => m.steps.some((s) => s.video?.status === "processing")) ?? false;
  const { set } = load;
  const setter = useRef(set);
  useEffect(() => {
    setter.current = set;
  });
  useEffect(() => {
    if (!processing || dirty) return;
    let active = true;
    const timer = setInterval(() => {
      if (document.hidden) return;
      // A failed check keeps what is on screen; the next one tries again.
      getStudioCourse(code).then(
        (answer) => {
          if (active)
            setter.current((c) => (answer.course.version >= c.course.version ? answer : c));
        },
        () => {},
      );
    }, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [code, processing, dirty]);

  const back = (
    <Link
      href="/admin/online-courses"
      className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold hover:underline"
    >
      {t("back")}
    </Link>
  );

  if (!course || !draft) {
    return (
      <section className="flex flex-col gap-4">
        {back}
        {load.error === undefined ? (
          <p role="status" className={cn(ADMIN_PANEL, "p-6 text-admin-muted")}>
            {t("loading")}
          </p>
        ) : (
          <div role="alert" className={cn(ADMIN_PANEL, "p-6")}>
            <h1 className="text-lg font-bold">
              {t(load.error === 404 ? "notFound" : "loadError")}
            </h1>
            {load.error === 404 ? null : (
              <Button
                type="button"
                variant="outline"
                className={cn(ADMIN_BTN_OUTLINE, "mt-4 h-11")}
                onClick={load.retry}
              >
                {t("retry")}
              </Button>
            )}
          </div>
        )}
      </section>
    );
  }

  const readOnly = !course.canEdit || course.state === "in_review";

  function change(next: Draft) {
    if (!course || readOnly || running.current) return;
    setNotice(undefined);
    setEdits(
      isDirty(next, course) ? { version: edits?.version ?? course.version, draft: next } : null,
    );
  }

  const keep = (next: StudioCourseDetail) => load.set(() => ({ course: next }));

  /** False when the draft breaks a rule: the tab with the first problem opens. */
  function check(current: Draft) {
    const [path] = Object.keys(validate(current));
    if (!path) return true;
    const [area, id, index] = path.split(".");
    setShowErrors(true);
    focusInvalid.current = true;
    if (area === "modules") setOpenModule(current.modules[Number(id)]?.id);
    else setAt({ quizId: id!, index: Number(index) });
    setQuery({ tab: area === "modules" ? "lessons" : "quiz" });
    return false;
  }

  function failed(e: unknown) {
    if (errorStatus(e) === 401) return;
    const key = errorKey(e);
    // The screen turns read-only. Edits that were not saved stay visible.
    if (key === "in_review") load.refresh();
    setError(key);
    return key;
  }

  /** The course as saved, or null when saving did not work. */
  async function save(): Promise<StudioCourseDetail | null> {
    if (!edits) return course!;
    if (!check(edits.draft)) return null;
    try {
      const answer = await saveDraft(code, toRequest(edits.draft, edits.version));
      keep(answer.course);
      setEdits(null);
      setShowErrors(false);
      // A new module gets its real id from the server.
      const open = edits.draft.modules.findIndex((m) => m.id === openModule);
      if (open >= 0) setOpenModule(answer.course.modules[open]?.id);
      // So does a new quiz.
      const place = (c: Draft) => c.modules.flatMap((m) => m.steps);
      const chosen = place(edits.draft).findIndex((s) => s.id === at.quizId);
      if (chosen >= 0) setAt({ ...at, quizId: place(answer.course)[chosen]!.id });
      return answer.course;
    } catch (e) {
      failed(e);
      return null;
    }
  }

  async function run<T>(work: () => Promise<T>): Promise<T | undefined> {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      return await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const addLesson = async ({ file, title, moduleId }: NewVideo) =>
    (await run(async () => {
      const index = draft.modules.findIndex((m) => m.id === moduleId);
      const saved = await save();
      if (!saved) return false;
      try {
        // shortcut: the file itself is not sent to `uploadUrl`; upload it when there is a video host (D33).
        const answer = await addVideo(code, {
          version: saved.version,
          moduleId: saved.modules[index]!.id,
          title,
          fileName: file.name,
          contentType: videoType(file),
          size: file.size,
        });
        keep(answer.course);
        setOpenModule(answer.course.modules[index]?.id);
        setNotice("videoAdded");
        return true;
      } catch (e) {
        failed(e);
        return false;
      }
    })) ?? false;

  const addLessonFile = async ({ file, title, lessonId }: NewFile) =>
    (await run(async () => {
      const saved = await save();
      if (!saved) return false;
      try {
        // shortcut: the file itself is not sent to `uploadUrl`; upload it when there is storage (P3.1-05).
        const answer = await addFile(code, {
          version: saved.version,
          lessonId,
          title,
          fileName: file.name,
          size: file.size,
        });
        keep(answer.course);
        setNotice("fileAdded");
        return true;
      } catch (e) {
        failed(e);
        return false;
      }
    })) ?? false;

  /** The preview shows the saved draft, so edits are saved first. */
  const preview = () =>
    run(async () => {
      if (await save()) router.push(`/admin/online-courses/${encodeURIComponent(code)}/preview`);
    });

  const send = (note: string) =>
    run(async () => {
      const saved = await save();
      // The reason shows on the page, behind this dialog.
      if (!saved) return void setDialogOpen(false);
      try {
        const answer = await submitDraft(code, { version: saved.version, note });
        keep(answer.course);
        sent.current = true;
        setNotice(saved.availability === "new" ? "sentNew" : "sent");
        setDialogOpen(false);
      } catch (e) {
        const key = failed(e);
        if (key === "version_conflict" || key === "in_review") setDialogOpen(false);
        // Shown in the dialog, not twice.
        else setError(undefined);
        return key;
      }
    });

  async function loadNewer() {
    try {
      keep((await getStudioCourse(code)).course);
      setEdits(null);
      setShowErrors(false);
      setError(undefined);
    } catch (e) {
      if (errorStatus(e) !== 401) setError("version_conflict");
    }
  }

  const lockReason = course.state === "in_review" ? "inReview" : "noEdit";

  return (
    <section data-editor className="flex min-w-0 flex-col gap-5">
      <div className="flex flex-col gap-1">
        {back}
        <AdminPageHeader
          title={course.title}
          subtitle={`${course.code} · ${course.trainer.name}`}
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                className={cn(ADMIN_BTN_OUTLINE, "h-11")}
                aria-disabled={busy}
                onClick={() => void preview()}
              >
                {t("preview")}
              </Button>
              {course.canPublish ? (
                <Button
                  type="button"
                  variant="outline"
                  className={cn(ADMIN_BTN_OUTLINE, "h-11")}
                  aria-disabled={busy}
                  onClick={() => {
                    if (busy) return;
                    setNotice(undefined);
                    setPublishing(true);
                  }}
                >
                  {t(course.availability === "published" ? "publish.unpublish" : "publish.again")}
                </Button>
              ) : null}
              {readOnly ? null : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(ADMIN_BTN_PRIMARY, "aria-disabled:opacity-50")}
                    // Not `disabled`, which would drop focus while it saves.
                    aria-disabled={busy || !dirty}
                    onClick={() => {
                      if (dirty)
                        void run(async () => {
                          if (await save()) setNotice("saved");
                        });
                    }}
                  >
                    {t(busy ? "saving" : "save")}
                  </Button>
                  <Button
                    ref={sendButton}
                    type="button"
                    className={ADMIN_BTN_RED}
                    aria-disabled={busy}
                    onClick={() => {
                      if (busy || !check(draft)) return;
                      sent.current = false;
                      setError(undefined);
                      setDialogOpen(true);
                    }}
                  >
                    {t("send.open")}
                  </Button>
                </>
              )}
            </>
          }
        />
        <p role="status" className="mt-2 text-base">
          <AvailabilityChip availability={course.availability} className="mr-2" />
          {course.availability === "published"
            ? t(`status.${course.state}`)
            : `${t(`status.${course.availability}`)} ${t(`status.offline.${course.state}`)}`}
          {dirty ? <strong className="ml-2 text-admin-warn-text">{t("unsaved")}</strong> : null}
        </p>
      </div>

      {course.sentBack ? (
        <div className="rounded-md bg-admin-warn-bg px-4 py-3 text-sm text-admin-warn-text">
          <p className="font-bold">
            {t("sentBack", { by: course.sentBack.by, date: formatCourseDate(course.sentBack.at) })}
          </p>
          <p className="mt-1 break-words">{course.sentBack.comment}</p>
        </div>
      ) : null}
      {readOnly ? (
        <p className={cn(ADMIN_PANEL, "px-4 py-3 text-sm font-semibold")}>{t(lockReason)}</p>
      ) : null}
      {notice ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
        >
          {t(`notice.${notice}`)}
        </p>
      ) : null}
      {showErrors && Object.keys(errors).length ? (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {t("errors.invalid")}
        </p>
      ) : null}
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive"
        >
          <p>{t(`errors.${error}`)}</p>
          {error === "version_conflict" ? (
            <Button
              type="button"
              variant="outline"
              className={cn(ADMIN_BTN_OUTLINE, "h-11")}
              onClick={() => void loadNewer()}
            >
              {t("loadNewer")}
            </Button>
          ) : null}
        </div>
      ) : null}

      <div role="group" aria-label={t("tabsLabel")} className="flex flex-wrap gap-1.5">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setQuery({ tab: key })}
            className={cn(
              "min-h-11 cursor-pointer rounded-full border px-4.5 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/30",
              tab === key
                ? "border-admin-ink bg-admin-ink text-white"
                : "border-admin-control bg-white text-admin-ink",
            )}
          >
            {t(`tabs.${key}`)}
          </button>
        ))}
      </div>

      {tab === "lessons" ? (
        <LessonsTab
          draft={draft}
          errors={errors}
          readOnly={readOnly}
          openId={openModule ?? draft.modules[0]?.id ?? ""}
          onOpen={setOpenModule}
          onChange={change}
          code={code}
          onAddVideo={addLesson}
          onAddFile={addLessonFile}
        />
      ) : tab === "quiz" ? (
        <QuizTab
          draft={draft}
          errors={errors}
          readOnly={readOnly}
          at={at}
          onAt={setAt}
          onChange={change}
        />
      ) : tab === "completion" ? (
        <CompletionTab draft={draft} readOnly={readOnly} onChange={change} />
      ) : null}
      {/* Stays mounted, so a price that was typed survives a look at another tab. */}
      <div hidden={tab !== "access"}>
        <SaleTab course={course} onSaved={keep} />
      </div>

      {publishing ? (
        <PublishDialog
          course={course}
          noticeRef={noticeRef}
          onClose={() => setPublishing(false)}
          // Unsaved edits are apart from the course that was loaded, and stay.
          onChanged={keep}
          onStale={load.refresh}
          onDone={({ message }) => setNotice(message as "published" | "unpublished" | "stale")}
        />
      ) : null}

      <Dialog
        open={dialogOpen}
        onOpenChange={(next) => {
          if (!next && !running.current) setDialogOpen(false);
        }}
      >
        <DialogContent
          closeLabel={t("send.close")}
          onCloseAutoFocus={(event) => {
            // Opened from state, so focus is put back here. A sent course has no button left.
            event.preventDefault();
            (sent.current ? noticeRef.current : sendButton.current)?.focus();
          }}
        >
          <SendDialogBody onCancel={() => setDialogOpen(false)} onSend={send} />
        </DialogContent>
      </Dialog>
    </section>
  );
}
