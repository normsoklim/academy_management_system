"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  useFieldArray,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetFocus,
} from "react-hook-form";

import { Button } from "@/components/admin/button";

import { CourseContentPreview } from "./CourseContentPreview";
import { ControlField, controlClass } from "./CourseParts";
import { CONTENT_LIMITS, courseFieldErrorKeys, type CourseFormInput } from "./schema";

type ListName = "objectives" | "outline" | "agenda";

type FormProps = {
  control: Control<CourseFormInput>;
  register: UseFormRegister<CourseFormInput>;
  errors: FieldErrors<CourseFormInput>;
  setFocus: UseFormSetFocus<CourseFormInput>;
};

function useErrorText() {
  const tErrors = useTranslations("Admin.courses.form.errors");
  return (key: string | undefined) =>
    key ? tErrors(courseFieldErrorKeys.find((k) => k === key) ?? "invalid") : undefined;
}

/** The text of the public course page (D62): what people learn, skills, modules or agenda. */
export function CourseContentFields({
  getValues,
  readOnly,
  live,
  ...form
}: FormProps & {
  getValues: UseFormGetValues<CourseFormInput>;
  readOnly: boolean;
  live: boolean;
}) {
  const t = useTranslations("Admin.courses.form.content");
  const errorText = useErrorText();
  const [mode, outline, agenda] = useWatch({
    control: form.control,
    name: ["mode", "outline", "agenda"],
  });
  const webinar = mode === "online_live";
  // What was typed for the other mode is dropped on save, so say so.
  const hiddenFilled = (webinar ? outline : agenda).some((item) =>
    Object.values(item).some((value) => value.trim()),
  );
  const skillsError = errorText(form.errors.skills?.message);

  return (
    <div className="flex min-w-0 flex-col gap-5 md:col-span-2">
      <div className="text-[12px] leading-relaxed text-admin-muted">
        <p>{t("note")}</p>
        <p>{t("batchNote")}</p>
      </div>
      {live && !readOnly && (
        <p className="rounded-md bg-admin-soft px-3.5 py-3 text-[13px] font-semibold">
          {t("liveWarning")}
        </p>
      )}
      <div role="status" className="empty:hidden">
        {hiddenFilled && (
          <p className="rounded-md bg-admin-soft px-3.5 py-3 text-[13px] font-semibold">
            {t(webinar ? "switchToWebinar" : "switchToCourse")}
          </p>
        )}
      </div>
      <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-7">
        <ContentList {...form} name="objectives" />
        <ControlField
          id="course-skills"
          label={t(webinar ? "skillsWebinar" : "skills")}
          hint={t("skillsHint")}
          error={skillsError}
        >
          {(describedBy) => (
            <textarea
              id="course-skills"
              rows={4}
              aria-describedby={describedBy}
              aria-invalid={skillsError ? true : undefined}
              className={`${controlClass} h-auto py-3`}
              {...form.register("skills")}
            />
          )}
        </ControlField>
        {/* Keyed so that each list keeps its own focus and announcement state. */}
        {webinar ? (
          <ContentList key="agenda" {...form} name="agenda" />
        ) : (
          <ContentList key="outline" {...form} name="outline" />
        )}
      </fieldset>
      {/* Outside the fieldset: people who cannot edit may still preview. */}
      <CourseContentPreview getValues={getValues} />
    </div>
  );
}

const LIST_LABELS = {
  objectives: { title: "objectives", item: "objective", add: "addObjective" },
  outline: { title: "outline", item: "module", add: "addModule" },
  agenda: { title: "agenda", item: "agendaItem", add: "addAgenda" },
} as const;

const EMPTY_ITEM = {
  objectives: { title: "", text: "" },
  outline: { title: "", text: "", topics: "" },
  agenda: { time: "", title: "", text: "" },
};

function ContentList({
  name,
  control,
  register,
  errors,
  setFocus,
}: FormProps & { name: ListName }) {
  const t = useTranslations("Admin.courses.form.content");
  const errorText = useErrorText();
  const { fields, append, remove, move } = useFieldArray({ control, name });
  const [announced, setAnnounced] = useState({ text: "", count: 0 });
  const pendingFocus = useRef<(() => void) | null>(null);
  const labels = LIST_LABELS[name];
  const id = `course-${name}`;
  const listError = errorText(errors[name]?.root?.message ?? errors[name]?.message);

  // After a move or removal the target only exists once the list has re-rendered.
  useEffect(() => {
    pendingFocus.current?.();
    pendingFocus.current = null;
  });

  const announce = (text: string) => setAnnounced((last) => ({ text, count: last.count + 1 }));
  const focusId = (target: string) => () => document.getElementById(target)?.focus();

  function moveItem(from: number, to: number, item: string) {
    move(from, to);
    // At an end of the list the pressed button is disabled, so focus the other one.
    const up = to < from ? to > 0 : to === fields.length - 1;
    pendingFocus.current = focusId(`${id}-${to}-${up ? "up" : "down"}`);
    announce(t("moved", { item }));
  }

  function removeItem(index: number, item: string) {
    remove(index);
    pendingFocus.current =
      fields.length === 1
        ? focusId(`${id}-add`)
        : () => setFocus(`${name}.${Math.min(index, fields.length - 2)}.title`);
    announce(t("removed", { item }));
  }

  return (
    <div role="group" aria-labelledby={`${id}-title`} className="flex min-w-0 flex-col gap-3">
      <p id={`${id}-title`} className="text-sm font-bold">
        {t(labels.title)}
      </p>
      {listError && (
        <p role="alert" className="text-sm text-destructive">
          {listError}
        </p>
      )}
      {fields.map((field, index) => {
        const item = t(labels.item, { number: index + 1 });
        const itemErrors = errors[name]?.[index] as
          Partial<Record<"title" | "text" | "topics" | "time", { message?: string }>> | undefined;
        const row = (
          part: "title" | "text" | "topics" | "time",
          label: string,
          render: (props: {
            id: string;
            "aria-describedby": string | undefined;
            "aria-invalid": true | undefined;
          }) => ReactNode,
          hint?: string,
          className?: string,
        ) => {
          const error = errorText(itemErrors?.[part]?.message);
          const controlId = `${id}-${index}-${part}`;
          return (
            <ControlField
              id={controlId}
              label={label}
              required={part !== "topics"}
              hint={hint}
              error={error}
              className={className}
            >
              {(describedBy) =>
                render({
                  id: controlId,
                  "aria-describedby": describedBy,
                  "aria-invalid": error ? true : undefined,
                })
              }
            </ControlField>
          );
        };

        return (
          <fieldset key={field.id} className="min-w-0 rounded-lg border border-admin-border p-4">
            <legend className="px-1 text-[12px] font-bold text-admin-muted">{item}</legend>
            <div className="flex flex-col gap-3.5">
              <div className="flex justify-end gap-2">
                <IconButton
                  id={`${id}-${index}-up`}
                  label={t("moveUp", { item })}
                  onClick={() => moveItem(index, index - 1, item)}
                  disabled={index === 0}
                >
                  <ArrowUpIcon aria-hidden="true" />
                </IconButton>
                <IconButton
                  id={`${id}-${index}-down`}
                  label={t("moveDown", { item })}
                  onClick={() => moveItem(index, index + 1, item)}
                  disabled={index === fields.length - 1}
                >
                  <ArrowDownIcon aria-hidden="true" />
                </IconButton>
                <IconButton
                  id={`${id}-${index}-remove`}
                  label={t("remove", { item })}
                  onClick={() => removeItem(index, item)}
                >
                  <Trash2Icon aria-hidden="true" />
                </IconButton>
              </div>
              {name === "agenda" &&
                row(
                  "time",
                  t("time"),
                  (props) => (
                    <input
                      {...props}
                      type="time"
                      className={controlClass}
                      {...register(`agenda.${index}.time`)}
                    />
                  ),
                  undefined,
                  "sm:max-w-40",
                )}
              {row("title", t("itemTitle"), (props) => (
                <input
                  {...props}
                  className={controlClass}
                  {...register(`${name}.${index}.title`)}
                />
              ))}
              {row("text", t("itemText"), (props) => (
                <textarea
                  {...props}
                  rows={2}
                  className={`${controlClass} h-auto py-3`}
                  {...register(`${name}.${index}.text`)}
                />
              ))}
              {name === "outline" &&
                row(
                  "topics",
                  t("topics"),
                  (props) => (
                    <textarea
                      {...props}
                      rows={3}
                      className={`${controlClass} h-auto py-3`}
                      {...register(`outline.${index}.topics`)}
                    />
                  ),
                  t("topicsHint"),
                )}
            </div>
          </fieldset>
        );
      })}
      <Button
        id={`${id}-add`}
        type="button"
        variant="outline"
        className="self-start"
        disabled={fields.length >= CONTENT_LIMITS[name]}
        onClick={() => append(EMPTY_ITEM[name], { focusName: `${name}.${fields.length}.title` })}
      >
        <PlusIcon aria-hidden="true" />
        {t(labels.add)}
      </Button>
      <p role="status" className="sr-only">
        <span key={announced.count}>{announced.text}</span>
      </p>
    </div>
  );
}

function IconButton({
  label,
  ...props
}: {
  id: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={label}
      title={label}
      {...props}
    />
  );
}
