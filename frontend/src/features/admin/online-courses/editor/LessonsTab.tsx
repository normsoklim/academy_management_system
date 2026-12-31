import { ChevronDownIcon, ChevronUpIcon, PaperclipIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { controlClass, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_BTN_RED, ADMIN_PANEL } from "../../components/AdminPage";
import type { DraftStep } from "../api";
import {
  addModule,
  addQuiz,
  chooseFree,
  freeLesson,
  moduleIssues,
  moveStep,
  removeStep,
  stepState,
  type Draft,
} from "./draft";
import { FilesDialogBody, type NewFile } from "./FilesDialog";
import { videoSchema, type FieldError } from "./schema";

const moveButton =
  "flex size-11 cursor-pointer items-center justify-center rounded-md text-admin-muted outline-none hover:bg-admin-soft focus-visible:ring-3 focus-visible:ring-admin-ink/25 aria-disabled:cursor-default aria-disabled:opacity-30";

export type NewVideo = { file: File; title: string; moduleId: string };

const duration = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function LessonsTab({
  code,
  draft,
  errors,
  readOnly,
  openId,
  onOpen,
  onChange,
  onAddVideo,
  onAddFile,
}: {
  code: string;
  draft: Draft;
  errors: Record<string, FieldError>;
  readOnly: boolean;
  openId: string;
  onOpen: (id: string) => void;
  onChange: (draft: Draft) => void;
  /** Resolves to true when the lesson was added. */
  onAddVideo: (video: NewVideo) => Promise<boolean>;
  onAddFile: (file: NewFile) => Promise<boolean>;
}) {
  const t = useTranslations("Admin.courseEditor");
  const [filesOf, setFilesOf] = useState<string | null>(null);
  const filesButton = useRef<HTMLButtonElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const [removing, setRemoving] = useState<DraftStep | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const addQuizButton = useRef<HTMLButtonElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);
  const nameOf = (step: DraftStep) => step.title.trim() || t("lessons.noName");

  function move(moduleId: string, step: DraftStep, delta: -1 | 1, button: HTMLElement) {
    const modules = moveStep(draft.modules, moduleId, step.id, delta);
    if (readOnly || modules === draft.modules) return;
    const steps = modules.find((m) => m.id === moduleId)!.steps;
    setAnnouncement(
      t("lessons.moved", {
        title: nameOf(step),
        position: steps.findIndex((s) => s.id === step.id) + 1,
        total: steps.length,
      }),
    );
    // Reordering moves the DOM node, which drops focus.
    flushSync(() => onChange({ ...draft, modules }));
    button.focus();
  }

  const processing = draft.modules
    .flatMap((m) => m.steps)
    .filter((s) => s.video?.status === "processing");

  const lessons = draft.modules.flatMap((m) => m.steps).filter((s) => s.kind === "lesson");
  const free = freeLesson(draft);

  const filesLesson = draft.modules.flatMap((m) => m.steps).find((s) => s.id === filesOf);
  const filesButtonOf = (step: DraftStep) =>
    step.kind === "lesson" ? (
      <button
        type="button"
        aria-label={t("files.open", { title: nameOf(step), count: step.files.length })}
        className={cn(moveButton, "w-14 shrink-0 gap-1 text-sm font-semibold tabular-nums")}
        onClick={(e) => {
          filesButton.current = e.currentTarget;
          setFilesOf(step.id);
        }}
      >
        <PaperclipIcon aria-hidden="true" className="size-4" />
        {step.files.length}
      </button>
    ) : (
      // Keeps the names of quizzes as wide as those of lessons.
      <span className="w-14 shrink-0" />
    );

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className={cn(ADMIN_PANEL, "min-w-0 rounded-[20px] px-4 py-3 sm:px-6")}>
        <p role="status" className="sr-only">
          {announcement}
        </p>
        {draft.modules.map((group, index) => {
          const open = group.id === openId;
          const issues = moduleIssues(group, draft.quizzes);
          const error = errors[`modules.${index}.title`];
          return (
            <div key={group.id} className="border-b border-admin-line">
              <h2>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => onOpen(open ? "" : group.id)}
                  className="flex min-h-[60px] w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 rounded-sm py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25"
                >
                  <span className="min-w-0 text-lg font-bold break-words">
                    {group.title.trim() || t("lessons.untitled", { number: index + 1 })}
                  </span>
                  <span className="text-sm text-admin-muted">
                    {issues
                      ? t("lessons.toFix", { count: issues })
                      : t("lessons.allReady", { count: group.steps.length })}
                  </span>
                </button>
              </h2>
              {open ? (
                <div className="pb-4">
                  <FormField
                    label={t("lessons.moduleName")}
                    error={error ? t(`errors.${error}`) : undefined}
                    className="mb-3"
                  >
                    <Input
                      value={group.title}
                      readOnly={readOnly}
                      onChange={(e) =>
                        onChange({
                          ...draft,
                          modules: draft.modules.map((m) =>
                            m.id === group.id ? { ...m, title: e.target.value } : m,
                          ),
                        })
                      }
                    />
                  </FormField>
                  {group.steps.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-admin-muted">{t("lessons.emptyModule")}</p>
                      {readOnly || draft.modules.length === 1 ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(ADMIN_BTN_OUTLINE, "h-11")}
                          onClick={() => {
                            onChange({
                              ...draft,
                              modules: draft.modules.filter((m) => m !== group),
                            });
                            onOpen("");
                            addButton.current?.focus();
                          }}
                        >
                          {t("lessons.removeModule")}
                        </Button>
                      )}
                    </div>
                  ) : null}
                  <ol>
                    {group.steps.map((step, i) => {
                      const state = stepState(step, draft.quizzes[step.id]);
                      const stepError = errors[`modules.${index}.steps.${i}.title`];
                      const errorId = `step-error-${step.id}`;
                      return (
                        <li
                          key={step.id}
                          className="flex min-h-[58px] flex-wrap items-center gap-x-3 border-t border-admin-line py-1.5"
                        >
                          {readOnly ? (
                            <span className="min-w-0 flex-[1_1_12rem] font-semibold break-words">
                              {i + 1}. {step.title}
                            </span>
                          ) : (
                            <span className="min-w-0 flex-[1_1_calc(100%-8rem)]">
                              <Input
                                aria-label={t("lessons.stepName", { number: i + 1 })}
                                aria-invalid={stepError ? true : undefined}
                                aria-describedby={stepError ? errorId : undefined}
                                className="h-11 font-semibold"
                                value={step.title}
                                onChange={(e) =>
                                  onChange({
                                    ...draft,
                                    modules: draft.modules.map((m) => ({
                                      ...m,
                                      steps: m.steps.map((s) =>
                                        s.id === step.id ? { ...s, title: e.target.value } : s,
                                      ),
                                    })),
                                  })
                                }
                              />
                              {stepError ? (
                                <span
                                  id={errorId}
                                  role="alert"
                                  className="text-sm text-destructive"
                                >
                                  {t(`errors.${stepError}`)}
                                </span>
                              ) : null}
                            </span>
                          )}
                          <span className="flex shrink-0">{filesButtonOf(step)}</span>
                          {readOnly ? null : (
                            <span className="flex w-11 shrink-0">
                              {step.final || step.free ? null : (
                                <button
                                  type="button"
                                  aria-label={t("lessons.remove", { title: nameOf(step) })}
                                  className={moveButton}
                                  onClick={(e) => {
                                    removeButton.current = e.currentTarget;
                                    setRemoving(step);
                                  }}
                                >
                                  <Trash2Icon aria-hidden="true" className="size-4" />
                                </button>
                              )}
                            </span>
                          )}
                          {readOnly ? null : (
                            <span className="flex w-[88px] shrink-0">
                              {step.final
                                ? null
                                : ([-1, 1] as const).map((delta) => (
                                    <button
                                      key={delta}
                                      type="button"
                                      // Not `disabled`: the focused button stays focused at the end.
                                      aria-disabled={
                                        moveStep(draft.modules, group.id, step.id, delta) ===
                                        draft.modules
                                      }
                                      aria-label={t(delta < 0 ? "lessons.up" : "lessons.down", {
                                        title: nameOf(step),
                                      })}
                                      className={moveButton}
                                      onClick={(e) => move(group.id, step, delta, e.currentTarget)}
                                    >
                                      {delta < 0 ? (
                                        <ChevronUpIcon aria-hidden="true" className="size-4" />
                                      ) : (
                                        <ChevronDownIcon aria-hidden="true" className="size-4" />
                                      )}
                                    </button>
                                  ))}
                            </span>
                          )}
                          <span
                            className={cn(
                              "text-sm font-semibold",
                              state.key === "ready"
                                ? "text-[#166534]"
                                : state.key === "processing"
                                  ? "text-[#0369a1]"
                                  : "text-admin-warn-text",
                            )}
                          >
                            {t(`state.${state.key}`, {
                              percent: state.key === "processing" ? state.percent : 0,
                            })}
                          </span>
                          {step.free ? (
                            <span className="rounded-full bg-admin-soft px-2.5 py-0.5 text-[12px] font-bold">
                              {t("free.tag")}
                            </span>
                          ) : null}
                          <span className="ml-auto text-right text-sm text-admin-muted">
                            {step.kind === "quiz"
                              ? draft.quizzes[step.id]?.length
                                ? t("lessons.questions", { count: draft.quizzes[step.id]!.length })
                                : ""
                              : step.durationSeconds
                                ? duration(step.durationSeconds)
                                : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  {readOnly ? null : (
                    <Button
                      ref={addQuizButton}
                      type="button"
                      variant="outline"
                      className={cn(ADMIN_BTN_OUTLINE, "mt-3 h-11")}
                      onClick={() => {
                        onChange(addQuiz(draft, group.id, `new-${crypto.randomUUID()}`));
                        setAnnouncement(t("lessons.quizAdded"));
                      }}
                    >
                      {t("lessons.addQuiz")}
                    </Button>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
        {readOnly ? null : (
          <Button
            ref={addButton}
            type="button"
            variant="outline"
            className={cn(ADMIN_BTN_OUTLINE, "my-3 h-11")}
            onClick={() => {
              const id = `new-${crypto.randomUUID()}`;
              onChange({ ...draft, modules: addModule(draft.modules, id) });
              onOpen(id);
            }}
          >
            {t("lessons.addModule")}
          </Button>
        )}
      </section>

      <aside className={cn(ADMIN_PANEL, "min-w-0 rounded-[20px] p-6")}>
        <h2 className="text-lg font-bold">{t("free.title")}</h2>
        {readOnly || !lessons.length ? (
          <p className="mt-2 text-sm break-words text-admin-muted">
            {free ? nameOf(free) : t(lessons.length ? "free.automatic" : "free.none")}
          </p>
        ) : (
          <FormField
            id="free-lesson"
            label={t("free.label")}
            hint={t("free.hint")}
            className="mt-3 mb-6"
          >
            <select
              id="free-lesson"
              className={cn(controlClass, "h-[50px]")}
              value={free?.id ?? ""}
              onChange={(e) =>
                onChange({ ...draft, modules: chooseFree(draft.modules, e.target.value) })
              }
            >
              {/* Only a new course has no choice yet. */}
              {free ? null : <option value="">{t("free.automatic")}</option>}
              {lessons.map((s) => (
                <option key={s.id} value={s.id}>
                  {nameOf(s)}
                </option>
              ))}
            </select>
          </FormField>
        )}
        <h2 className="mt-6 text-lg font-bold">{t("video.title")}</h2>
        {readOnly ? (
          <p className="mt-2 text-sm text-admin-muted">{t("video.readOnly")}</p>
        ) : (
          <VideoForm draft={draft} openId={openId} onAddVideo={onAddVideo} />
        )}
        {processing.map((step) => (
          <div key={step.id} className="mt-5">
            <h3 className="text-[15px] font-bold break-words">{step.title}</h3>
            <div
              role="progressbar"
              aria-label={t("video.progress", { title: step.title })}
              aria-valuenow={step.video!.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-2 h-2 overflow-hidden rounded-full bg-admin-line"
            >
              <div className="h-2 bg-[#0369a1]" style={{ width: `${step.video!.percent}%` }} />
            </div>
            <p className="mt-2 text-sm text-admin-muted">
              {t("video.processed", { percent: step.video!.percent })}
            </p>
          </div>
        ))}
      </aside>

      <Dialog open={filesLesson !== undefined} onOpenChange={(open) => !open && setFilesOf(null)}>
        <DialogContent
          closeLabel={t("send.close")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            filesButton.current?.focus();
          }}
        >
          {filesLesson ? (
            <FilesDialogBody
              code={code}
              lesson={filesLesson}
              name={nameOf(filesLesson)}
              readOnly={readOnly}
              onRemove={(fileId) =>
                onChange({
                  ...draft,
                  modules: draft.modules.map((m) => ({
                    ...m,
                    steps: m.steps.map((s) =>
                      s === filesLesson
                        ? { ...s, files: s.files.filter((f) => f.id !== fileId) }
                        : s,
                    ),
                  })),
                })
              }
              onAdd={async (file) => {
                const added = await onAddFile(file);
                // The reason shows on the page, behind this dialog.
                if (!added) setFilesOf(null);
                return added;
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent
          closeLabel={t("send.close")}
          onCloseAutoFocus={(event) => {
            // The row, and its button, are gone after removing.
            event.preventDefault();
            const button = removeButton.current;
            (button?.isConnected ? button : addQuizButton.current)?.focus();
          }}
        >
          {removing ? (
            <>
              <DialogHeader>
                <DialogTitle className="break-words">
                  {t("lessons.removeTitle", { title: nameOf(removing) })}
                </DialogTitle>
                <DialogDescription>
                  {t(removing.kind === "quiz" ? "lessons.removeQuiz" : "lessons.removeLesson")}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  className={ADMIN_BTN_OUTLINE}
                  onClick={() => setRemoving(null)}
                >
                  {t("send.cancel")}
                </Button>
                <Button
                  type="button"
                  className={ADMIN_BTN_RED}
                  onClick={() => {
                    onChange(removeStep(draft, removing.id));
                    setAnnouncement(t("lessons.removed", { title: nameOf(removing) }));
                    setRemoving(null);
                  }}
                >
                  {t("lessons.removeConfirm")}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VideoForm({
  draft,
  openId,
  onAddVideo,
}: {
  draft: Draft;
  openId: string;
  onAddVideo: (video: NewVideo) => Promise<boolean>;
}) {
  const t = useTranslations("Admin.courseEditor");
  const [file, setFile] = useState<File>();
  const [title, setTitle] = useState("");
  const [chosen, setChosen] = useState("");
  const [errors, setErrors] = useState<Partial<Record<"file" | "title", FieldError>>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const moduleId = [chosen, openId, draft.modules[0]?.id ?? ""].find((id) =>
    draft.modules.some((m) => m.id === id),
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = videoSchema.safeParse({ file, title });
    const found = Object.fromEntries(
      result.error?.issues.map((i) => [i.path[0], i.message as FieldError]) ?? [],
    );
    setErrors(found);
    if (!result.success || !moduleId) return;
    if (await onAddVideo({ ...result.data, moduleId })) {
      setFile(undefined);
      setTitle("");
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="mt-3 flex flex-col gap-3">
      <FormField
        label={t("video.file")}
        hint={t("video.fileHint")}
        error={errors.file ? t(`errors.${errors.file}`) : undefined}
        required
      >
        <Input
          ref={fileInput}
          type="file"
          accept="video/mp4,video/quicktime,.mp4,.mov"
          className="h-auto py-3 text-sm"
          onChange={(e) => setFile(e.target.files?.[0])}
        />
      </FormField>
      <FormField
        label={t("video.lessonTitle")}
        error={errors.title ? t(`errors.${errors.title}`) : undefined}
        required
      >
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </FormField>
      <FormField id="video-module" label={t("video.module")}>
        <select
          id="video-module"
          className={cn(controlClass, "h-[50px]")}
          value={moduleId}
          onChange={(e) => setChosen(e.target.value)}
        >
          {draft.modules.map((m, i) => (
            <option key={m.id} value={m.id}>
              {m.title.trim() || t("lessons.untitled", { number: i + 1 })}
            </option>
          ))}
        </select>
      </FormField>
      <p className="text-sm text-admin-muted">{t("video.sample")}</p>
      <Button type="submit" variant="outline" className={cn(ADMIN_BTN_OUTLINE, "h-11")}>
        {t("video.add")}
      </Button>
    </form>
  );
}
