"use client";

import { useState } from "react";
import { useForm, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { ApiError, submitInquiry } from "@/lib/api/client";
import { inquirySchema, inquiryTopics, type InquiryInput } from "../schema";

const inputClass =
  "w-full rounded-xl border border-border bg-card px-4 py-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";
const labelClass = "text-sm font-semibold";

export function InquiryForm() {
  const t = useTranslations("Contact.form");
  const locale = useLocale();
  const [failed, setFailed] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<InquiryInput>({
    resolver: zodResolver(inquirySchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      topic: "" as InquiryInput["topic"],
      message: "",
    },
  });

  async function onSubmit(values: InquiryInput) {
    setFailed(false);
    try {
      await submitInquiry({ ...values, locale });
      setSentTo(values.email);
    } catch (e) {
      const fieldErrors =
        e instanceof ApiError && e.status === 400
          ? (e.body as { errors?: Record<string, string> } | null)?.errors
          : null;
      if (fieldErrors) {
        for (const [field, key] of Object.entries(fieldErrors)) {
          setError(field as FieldPath<InquiryInput>, { message: key }, { shouldFocus: true });
        }
      } else {
        setFailed(true);
      }
    }
  }

  if (sentTo) {
    return (
      <div role="status" className="space-y-4">
        <h3 ref={(el) => el?.focus()} tabIndex={-1} className="text-xl font-bold outline-none">
          {t("successTitle")}
        </h3>
        <p className="text-muted-foreground">{t("successText", { email: sentTo })}</p>
        <Button
          variant="outline"
          onClick={() => {
            reset();
            setSentTo(null);
          }}
        >
          {t("sendAnother")}
        </Button>
      </div>
    );
  }

  const err = (f: keyof InquiryInput) =>
    errors[f] ? (
      <p id={`${f}-error`} className="text-sm text-destructive">
        {t(`errors.${errors[f]!.message as "nameRequired"}`)}
      </p>
    ) : null;
  const a11y = (f: keyof InquiryInput, hint?: string) => ({
    id: f,
    "aria-invalid": errors[f] ? true : undefined,
    "aria-describedby": [errors[f] && `${f}-error`, hint].filter(Boolean).join(" ") || undefined,
  });
  const star = (
    <span aria-hidden="true" className="text-destructive">
      {" "}
      *
    </span>
  );

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="space-y-5">
      {failed && (
        <div role="alert" className="rounded-xl border border-destructive bg-destructive/10 p-4">
          <p className="font-semibold text-destructive">{t("errorTitle")}</p>
          <p className="text-sm">{t("errorText")}</p>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="name" className={labelClass}>
            {t("name")}
            {star}
          </label>
          <input
            {...register("name")}
            {...a11y("name")}
            aria-required="true"
            autoComplete="name"
            className={inputClass}
          />
          {err("name")}
        </div>
        <div className="space-y-2">
          <label htmlFor="email" className={labelClass}>
            {t("email")}
            {star}
          </label>
          <input
            {...register("email")}
            {...a11y("email")}
            type="email"
            aria-required="true"
            autoComplete="email"
            className={inputClass}
          />
          {err("email")}
        </div>
        <div className="space-y-2">
          <label htmlFor="phone" className={labelClass}>
            {t("phone")}
          </label>
          <input
            {...register("phone")}
            {...a11y("phone", "phone-hint")}
            type="tel"
            autoComplete="tel"
            className={inputClass}
          />
          <p id="phone-hint" className="text-sm text-muted-foreground">
            {t("phoneHint")}
          </p>
          {err("phone")}
        </div>
        <div className="space-y-2">
          <label htmlFor="topic" className={labelClass}>
            {t("topic")}
            {star}
          </label>
          <select
            {...register("topic")}
            {...a11y("topic")}
            aria-required="true"
            className={inputClass}
          >
            <option value="" disabled>
              {t("topicPlaceholder")}
            </option>
            {inquiryTopics.map((k) => (
              <option key={k} value={k}>
                {t(`topics.${k}`)}
              </option>
            ))}
          </select>
          {err("topic")}
        </div>
      </div>
      <div className="space-y-2">
        <label htmlFor="message" className={labelClass}>
          {t("message")}
          {star}
        </label>
        <textarea
          {...register("message")}
          {...a11y("message")}
          rows={6}
          aria-required="true"
          className={inputClass}
        />
        {err("message")}
      </div>
      <AgreementLine kind="contact" />
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
