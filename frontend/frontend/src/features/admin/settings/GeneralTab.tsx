"use client";

import { useTranslations } from "next-intl";
import { useWatch } from "react-hook-form";

import type { SettingsResponse } from "./api";
import { CARD, Field, Footer, Notice, useCardForm } from "./parts";
import { generalSchema, rulesSchema, type Settings } from "./schema";

type Props = { data: SettingsResponse; onSaved: (next: SettingsResponse) => void };

const pickAcademy = ({ academy }: Settings) => ({ academy });
const pickRules = (s: Settings) => ({
  khqrHoldMinutes: s.khqrHoldMinutes,
  transferHoldHours: s.transferHoldHours,
  membershipGraceDays: s.membershipGraceDays,
  defaultCompletionRules: s.defaultCompletionRules,
});

const ROWS = [["name", "email", "phone", "timeZone"], ["address"], ["openingHours", "languages"]];
const NUMBERS = ["khqrHoldMinutes", "transferHoldHours", "membershipGraceDays"] as const;

export function GeneralTab({ data, onSaved }: Props) {
  return (
    <div className="flex max-w-[910px] flex-col gap-5">
      <AcademyCard data={data} onSaved={onSaved} />
      <RulesCard data={data} onSaved={onSaved} />
    </div>
  );
}

function AcademyCard({ data, onSaved }: Props) {
  const t = useTranslations("Admin.settings.academy");
  const form = useCardForm(generalSchema, pickAcademy, data, onSaved);
  const { errors, isDirty, isSubmitting } = form.formState;
  return (
    <form noValidate onSubmit={form.onSubmit} data-unsaved={isDirty} className={CARD}>
      <h2 className="text-lg/[normal] font-bold">{t("title")}</h2>
      <p className="mt-1.5 text-[13px] text-admin-muted">{t("text")}</p>
      <Notice status={form.status} />
      {ROWS.map((row, i) => (
        <div
          key={row[0]}
          className={`grid gap-4 ${i === 0 ? "mt-[18px]" : "mt-4"} ${row.length > 1 ? "sm:grid-cols-2" : ""}`}
        >
          {(row as (keyof Settings["academy"])[]).map((name) => (
            <Field
              key={name}
              id={`academy-${name}`}
              label={t(name)}
              error={errors.academy?.[name]?.message}
            >
              {(props) => (
                <input
                  {...props}
                  type={name === "email" ? "email" : "text"}
                  {...form.register(`academy.${name}`)}
                />
              )}
            </Field>
          ))}
        </div>
      ))}
      <Footer saving={isSubmitting} onDiscard={form.discard} />
    </form>
  );
}

function RulesCard({ data, onSaved }: Props) {
  const t = useTranslations("Admin.settings.rules");
  const form = useCardForm(rulesSchema, pickRules, data, onSaved);
  const { errors, isDirty, isSubmitting } = form.formState;
  const rules = errors.defaultCompletionRules;
  const assessment = useWatch({
    control: form.control,
    name: "defaultCompletionRules.assessment",
  });
  return (
    <form noValidate onSubmit={form.onSubmit} data-unsaved={isDirty} className={CARD}>
      <h2 className="text-lg/[normal] font-bold">{t("title")}</h2>
      <p className="mt-1.5 text-[13px] text-admin-muted">{t("text")}</p>
      <Notice status={form.status} />
      <div className="mt-[18px] grid gap-4 sm:grid-cols-2">
        {NUMBERS.map((name) => (
          <Field key={name} id={name} label={t(name)} error={errors[name]?.message}>
            {(props) => (
              <input {...props} type="number" {...form.register(name, { valueAsNumber: true })} />
            )}
          </Field>
        ))}
        <Field id="minAttendance" label={t("minAttendance")} error={rules?.minAttendance?.message}>
          {(props) => (
            <input
              {...props}
              type="number"
              {...form.register("defaultCompletionRules.minAttendance", { valueAsNumber: true })}
            />
          )}
        </Field>
        <Field id="assessment" label={t("assessment")} error={rules?.assessment?.message}>
          {(props) => (
            <select
              {...props}
              {...form.register("defaultCompletionRules.assessment", {
                onChange: (e: { target: { value: string } }) => {
                  if (e.target.value !== "score")
                    form.setValue("defaultCompletionRules.passMark", null);
                },
              })}
            >
              {(["none", "pass_fail", "score"] as const).map((value) => (
                <option key={value} value={value}>
                  {t(`assessments.${value}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        {assessment === "score" ? (
          <Field id="passMark" label={t("passMark")} error={rules?.passMark?.message}>
            {(props) => (
              <input
                {...props}
                type="number"
                {...form.register("defaultCompletionRules.passMark", {
                  setValueAs: (v) => (v === "" || v === null ? null : Number(v)),
                })}
              />
            )}
          </Field>
        ) : null}
      </div>
      <Footer saving={isSubmitting} onDiscard={form.discard} />
    </form>
  );
}
