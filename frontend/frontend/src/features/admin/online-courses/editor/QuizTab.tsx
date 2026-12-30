import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import { FormField } from "@/components/ui/form-field";
import { controlClass, Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL } from "../../components/AdminPage";
import type { DraftQuestion } from "../api";
import type { Draft } from "./draft";
import type { FieldError } from "./schema";

export type QuizAt = { quizId: string; index: number };

const newId = () => `new-${crypto.randomUUID()}`;

export function QuizTab({
  draft,
  errors,
  readOnly,
  at,
  onAt,
  onChange,
}: {
  draft: Draft;
  errors: Record<string, FieldError>;
  readOnly: boolean;
  at: QuizAt;
  onAt: (at: QuizAt) => void;
  onChange: (draft: Draft) => void;
}) {
  const t = useTranslations("Admin.courseEditor");
  // Removing takes the pressed button away, so focus goes to the button that adds one.
  const addQuestionRef = useRef<HTMLButtonElement>(null);
  const addAnswerRef = useRef<HTMLButtonElement>(null);
  const quizzes = draft.modules.flatMap((m) => m.steps).filter((s) => s.kind === "quiz");
  const quiz = quizzes.find((s) => s.id === at.quizId) ?? quizzes[0];
  const panel = cn(ADMIN_PANEL, "max-w-3xl min-w-0 rounded-[20px] p-4 sm:p-7");
  if (!quiz) return <p className={panel}>{t("quiz.none")}</p>;

  const questions = draft.quizzes[quiz.id] ?? [];
  const index = Math.min(at.index, Math.max(questions.length - 1, 0));
  const question = questions[index];
  const path = `quizzes.${quiz.id}.${index}`;
  const message = (key: string) => {
    const error = errors[`${path}.${key}`];
    return error ? t(`errors.${error}`) : undefined;
  };
  const setQuestions = (next: DraftQuestion[]) =>
    onChange({ ...draft, quizzes: { ...draft.quizzes, [quiz.id]: next } });
  const patch = (change: Partial<DraftQuestion>) =>
    setQuestions(questions.map((q, i) => (i === index ? { ...q, ...change } : q)));

  function addQuestion() {
    const options = [
      { id: newId(), text: "" },
      { id: newId(), text: "" },
    ];
    setQuestions([
      ...questions,
      { id: newId(), kind: "single", text: "", options, right: [], lookAgain: null },
    ]);
    onAt({ quizId: quiz!.id, index: questions.length });
  }

  return (
    <section className={cn(panel, "flex flex-col gap-5")}>
      <FormField id="quiz-choose" label={t("quiz.choose")}>
        <select
          id="quiz-choose"
          className={cn(controlClass, "h-[50px]")}
          value={quiz.id}
          onChange={(e) => onAt({ quizId: e.target.value, index: 0 })}
        >
          {quizzes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title.trim() || t("lessons.noName")}
            </option>
          ))}
        </select>
      </FormField>
      <div role="group" aria-label={t("quiz.numbers")} className="flex flex-wrap gap-1.5">
        {questions.map((q, i) => (
          <button
            key={q.id}
            type="button"
            aria-pressed={i === index}
            aria-label={t("quiz.number", { number: i + 1 })}
            onClick={() => onAt({ quizId: quiz.id, index: i })}
            className={cn(
              "size-11 cursor-pointer rounded-full border text-[15px] font-bold outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/30",
              i === index
                ? "border-admin-ink bg-admin-ink text-white"
                : "border-admin-control bg-white",
            )}
          >
            {i + 1}
          </button>
        ))}
        {readOnly ? null : (
          <Button
            ref={addQuestionRef}
            type="button"
            variant="outline"
            className={cn(ADMIN_BTN_OUTLINE, "h-11")}
            onClick={addQuestion}
          >
            {t("quiz.addQuestion")}
          </Button>
        )}
      </div>
      {!question ? (
        <p className="text-sm text-admin-muted">{t("quiz.empty")}</p>
      ) : (
        <div key={question.id} className="flex flex-col gap-5">
          <FormField label={t("quiz.question")} error={message("text")}>
            <Textarea
              className="min-h-20"
              value={question.text}
              readOnly={readOnly}
              onChange={(e) => patch({ text: e.target.value })}
            />
          </FormField>
          <FormField id="quiz-kind" label={t("quiz.kind")}>
            <select
              id="quiz-kind"
              className={cn(controlClass, "h-[50px]")}
              value={question.kind}
              disabled={readOnly}
              onChange={(e) => {
                const kind = e.target.value as DraftQuestion["kind"];
                patch({
                  kind,
                  right: kind === "single" ? question.right.slice(0, 1) : question.right,
                });
              }}
            >
              <option value="single">{t("quiz.single")}</option>
              <option value="multiple">{t("quiz.multiple")}</option>
            </select>
          </FormField>
          <fieldset
            className="min-w-0"
            data-invalid={message("right") ? true : undefined}
            aria-describedby={message("right") ? "right-error" : undefined}
          >
            <legend className="text-sm font-semibold">{t("quiz.answers")}</legend>
            <ol className="mt-2 flex flex-col gap-2">
              {question.options.map((option, i) => {
                const right = question.right.includes(option.id);
                const error = message(`options.${i}.text`);
                return (
                  <li key={option.id}>
                    <div className="flex items-center gap-2">
                      <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                        <input
                          type={question.kind === "single" ? "radio" : "checkbox"}
                          name="right"
                          className="size-[22px] accent-[#166534]"
                          aria-label={t("quiz.right", { number: i + 1 })}
                          checked={right}
                          disabled={readOnly}
                          onChange={() =>
                            patch({
                              right:
                                question.kind === "single"
                                  ? [option.id]
                                  : right
                                    ? question.right.filter((id) => id !== option.id)
                                    : [...question.right, option.id],
                            })
                          }
                        />
                      </label>
                      <Input
                        aria-label={t("quiz.answer", { number: i + 1 })}
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `option-${option.id}-error` : undefined}
                        className={cn("min-w-0 flex-1", right && "border-2 border-[#166534]")}
                        value={option.text}
                        readOnly={readOnly}
                        onChange={(e) =>
                          patch({
                            options: question.options.map((o) =>
                              o.id === option.id ? { ...o, text: e.target.value } : o,
                            ),
                          })
                        }
                      />
                      {!readOnly && question.options.length > 2 ? (
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(ADMIN_BTN_OUTLINE, "size-11 shrink-0 p-0")}
                          aria-label={t("quiz.removeAnswer", { number: i + 1 })}
                          onClick={() => {
                            // The add button is not there while a question has six answers.
                            flushSync(() =>
                              patch({
                                options: question.options.filter((o) => o.id !== option.id),
                                right: question.right.filter((id) => id !== option.id),
                              }),
                            );
                            addAnswerRef.current?.focus();
                          }}
                        >
                          <XIcon aria-hidden="true" className="size-4" />
                        </Button>
                      ) : null}
                    </div>
                    {error ? (
                      <p
                        id={`option-${option.id}-error`}
                        role="alert"
                        className="mt-1 ml-13 text-sm text-destructive"
                      >
                        {error}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            {message("right") ? (
              <p id="right-error" role="alert" className="mt-2 text-sm text-destructive">
                {message("right")}
              </p>
            ) : null}
            {!readOnly && question.options.length < 6 ? (
              <Button
                ref={addAnswerRef}
                type="button"
                variant="outline"
                className={cn(ADMIN_BTN_OUTLINE, "mt-3 h-11")}
                onClick={() => patch({ options: [...question.options, { id: newId(), text: "" }] })}
              >
                {t("quiz.addAnswer")}
              </Button>
            ) : null}
          </fieldset>
          <FormField label={t("quiz.lookAgain")} hint={t("quiz.lookAgainHint")}>
            <Textarea
              className="min-h-20"
              maxLength={500}
              value={question.lookAgain ?? ""}
              readOnly={readOnly}
              onChange={(e) => patch({ lookAgain: e.target.value || null })}
            />
          </FormField>
          {readOnly ? null : (
            <Button
              type="button"
              variant="outline"
              className={cn(ADMIN_BTN_OUTLINE, "h-11 self-start text-admin-brand")}
              onClick={() => {
                setQuestions(questions.filter((_, i) => i !== index));
                onAt({ quizId: quiz.id, index: Math.max(index - 1, 0) });
                addQuestionRef.current?.focus();
              }}
            >
              {t("quiz.removeQuestion", { number: index + 1 })}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
