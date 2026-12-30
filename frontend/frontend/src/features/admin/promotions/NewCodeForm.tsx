"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_PRIMARY } from "../components/AdminPage";
import { createPromoCode, promoCodeSchema, type CodeScope, type PromoCode } from "./codes";
import { parseCents } from "@/features/admin/payments/schema";

type Values = {
  code: string;
  kind: "percent" | "amount";
  amount: string;
  scope: CodeScope;
  startsOn: string;
  endsOn: string;
  maxUses: string;
};

export const FIELD =
  "h-10 w-full min-w-0 rounded-[10px] border border-admin-control bg-[#faf9f7] px-2.5 text-[13px] text-admin-ink outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/25 aria-invalid:border-destructive";
const LABEL = "mb-1.5 block text-[12px] leading-tight font-semibold";
const SCOPES = ["all", "ai", "law", "webinars"] as const;
const ERROR = "mt-1 text-[12px] font-semibold text-[#b91c1c]";
/** Form field and the API fields it stands for, in screen order. */
const FIELDS: [keyof Values, ...string[]][] = [
  ["code", "code"],
  ["amount", "percentOff", "amountOffCents"],
  ["scope", "scope"],
  ["startsOn", "startsOn"],
  ["endsOn", "endsOn"],
  ["maxUses", "maxUses"],
];

export function NewCodeForm({
  onSaved,
  onClose,
}: {
  onSaved: (code: PromoCode) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Admin.promotions.codes");
  const [failed, setFailed] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    defaultValues: {
      code: "",
      kind: "percent",
      amount: "15",
      scope: "all",
      startsOn: "",
      endsOn: "",
      maxUses: "50",
    },
  });
  const { kind, amount } = useWatch({ control }) as Values;
  // Only picks the advice text, against early bird (20%) and member (10%) on the $40 sample.
  const strength = Number(amount) * (kind === "percent" ? 1 : 2.5);
  const codeField = register("code");

  useEffect(() => setFocus("code"), [setFocus]);

  /** Marks every field that has an error key and focuses the first one. */
  function showErrors(found: Partial<Record<string, string>>) {
    const fields = FIELDS.filter(([, ...names]) => names.some((n) => found[n]));
    for (const [field, ...names] of fields)
      setError(field, { message: names.map((n) => found[n]).find(Boolean) });
    if (fields[0]) setFocus(fields[0][0]);
    return fields.length > 0;
  }

  async function save(values: Values) {
    setFailed(false);
    const value = values.amount === "" ? Number.NaN : Number(values.amount);
    const parsed = promoCodeSchema.safeParse({
      code: values.code,
      percentOff: values.kind === "percent" ? value : null,
      amountOffCents: values.kind === "amount" ? (parseCents(values.amount) ?? Number.NaN) : null,
      scope: values.scope,
      startsOn: values.startsOn,
      endsOn: values.endsOn,
      maxUses: values.maxUses === "" ? null : Number(values.maxUses),
    });
    if (!parsed.success) {
      const found: Partial<Record<string, string>> = {};
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
      return void showErrors(found);
    }
    try {
      onSaved((await createPromoCode(parsed.data)).promoCode);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return;
      const body = e instanceof ApiError ? (e.body as { errors?: Record<string, string> }) : null;
      if (!showErrors(body?.errors ?? {})) setFailed(true);
    }
  }

  const invalid = (field: keyof Values) =>
    errors[field] ? { "aria-invalid": true as const, "aria-describedby": `pr-${field}-error` } : {};
  const fieldError = (field: keyof Values) =>
    errors[field] ? (
      <p id={`pr-${field}-error`} className={ERROR}>
        {t(`errors.${errors[field].message as "generic"}`)}
      </p>
    ) : null;
  const formError = failed ? "generic" : Object.keys(errors).length ? "fix" : null;

  return (
    <form noValidate onSubmit={handleSubmit(save)} aria-labelledby="new-code">
      <h2 id="new-code" className="text-lg leading-tight font-bold tracking-normal">
        {t("form.title")}
      </h2>
      <div className="mt-4 flex flex-col gap-3">
        <div>
          <label htmlFor="pr-code" className={LABEL}>
            {t("form.code")}
          </label>
          <input
            id="pr-code"
            className={cn(FIELD, "font-mono text-sm font-bold placeholder:text-[#746f67]")}
            placeholder={t("form.codeHint")}
            maxLength={20}
            autoComplete="off"
            {...invalid("code")}
            {...codeField}
            onChange={(e) => {
              e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
              void codeField.onChange(e);
            }}
          />
          {fieldError("code")}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="pr-kind" className={LABEL}>
              {t("form.type")}
            </label>
            <select id="pr-kind" className={FIELD} {...register("kind")}>
              <option value="percent">{t("form.percent")}</option>
              <option value="amount">{t("form.dollars")}</option>
            </select>
          </div>
          <div>
            <label htmlFor="pr-amount" className={LABEL}>
              {t("form.amount")}
            </label>
            <input
              id="pr-amount"
              type="number"
              min={1}
              step="any"
              className={FIELD}
              {...invalid("amount")}
              {...register("amount")}
            />
            {fieldError("amount")}
          </div>
        </div>
        <div>
          <label htmlFor="pr-scope" className={LABEL}>
            {t("form.scope")}
          </label>
          <select id="pr-scope" className={FIELD} {...invalid("scope")} {...register("scope")}>
            {SCOPES.map((s) => (
              <option key={s} value={s}>
                {t(`scope.${s}`)}
              </option>
            ))}
          </select>
          {fieldError("scope")}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {(["startsOn", "endsOn"] as const).map((name) => (
            <div key={name}>
              <label htmlFor={`pr-${name}`} className={LABEL}>
                {t(`form.${name}`)}
              </label>
              <input
                id={`pr-${name}`}
                type="date"
                className={FIELD}
                {...invalid(name)}
                {...register(name)}
              />
              {fieldError(name)}
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="pr-max" className={LABEL}>
            {t("form.maxUses")}
          </label>
          <input
            id="pr-max"
            type="number"
            min={1}
            className={FIELD}
            {...invalid("maxUses")}
            {...register("maxUses")}
          />
          {fieldError("maxUses")}
        </div>
      </div>
      <p className="mt-3.5 rounded-[12px] bg-admin-warn-bg px-3.5 py-3 text-[12px] leading-relaxed text-admin-warn-text">
        {t(strength > 20 ? "hint.big" : strength > 10 ? "hint.medium" : "hint.small")}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button type="button" variant="cancel" className="h-11 text-[13px]" onClick={onClose}>
          {t("form.cancel")}
        </Button>
        <Button
          type="submit"
          className={cn(ADMIN_BTN_PRIMARY, "h-11 text-[13px]")}
          disabled={isSubmitting}
        >
          {t("form.save")}
        </Button>
      </div>
      {formError ? (
        <p role="alert" className="mt-2.5 text-[12px] font-semibold text-[#b91c1c]">
          {t(`errors.${formError}`)}
        </p>
      ) : null}
    </form>
  );
}
