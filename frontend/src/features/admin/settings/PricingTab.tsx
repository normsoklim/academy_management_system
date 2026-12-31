"use client";

import { useTranslations } from "next-intl";

import { Switch } from "@/components/ui/switch";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import type { SettingsResponse } from "./api";
import { CARD, Field, Notice, SaveButton, useCardForm } from "./parts";
import { PlanPrice } from "./PlanPrice";
import { pricingSchema, type Settings } from "./schema";

export function PricingTab({
  data,
  onSaved,
}: {
  data: SettingsResponse;
  onSaved: (next: SettingsResponse) => void;
}) {
  const t = useTranslations("Admin.settings.pricing");
  const { user } = useSession();
  const toInput = (s: Settings) => ({
    discountStacking: s.discountStacking,
    memberPercent: `${s.memberPercent}%`,
    earlyBirdPercent: `${s.earlyBirdPercent}%`,
    earlyBirdDays: t("endsValue", { days: s.earlyBirdDays }),
  });
  const form = useCardForm(pricingSchema, toInput, data, onSaved);
  const { errors, isDirty, isSubmitting } = form.formState;
  const input = (name: "memberPercent" | "earlyBirdPercent" | "earlyBirdDays", label: string) => (
    <Field id={name} label={label} error={errors[name]?.message}>
      {(props) => <input {...props} type="text" {...form.register(name)} />}
    </Field>
  );

  return (
    <form noValidate onSubmit={form.onSubmit} data-unsaved={isDirty}>
      <Notice status={form.status} />
      <div className="flex flex-wrap items-start gap-5 [&>section]:flex-[1_1_100%] lg:[&>section]:flex-[1_1_420px]">
        <section className={CARD}>
          <h2 className="text-lg/[normal] font-bold">{t("membership")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {features.membership && user && can(user.role, "memberships.manage") ? (
              <PlanPrice kind="membership" />
            ) : null}
            {input("memberPercent", t("memberDiscount"))}
          </div>
          {features.lms && user && can(user.role, "online.sale") ? (
            <>
              <h2 className="mt-6 text-lg/[normal] font-bold">{t("learningPass")}</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <PlanPrice kind="learningPass" />
              </div>
            </>
          ) : null}
          <h2 className="mt-6 text-lg/[normal] font-bold">{t("earlyBird")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {input("earlyBirdPercent", t("discount"))}
            {input("earlyBirdDays", t("ends"))}
          </div>
        </section>
        <section className={CARD}>
          <h2 className="text-lg/[normal] font-bold">{t("group")}</h2>
          <ul className="mt-3 text-sm/[normal]">
            {data.settings.groupTiers.map(({ min, max, percent }) => (
              <li
                key={min}
                className="flex justify-between gap-3 border-t border-admin-line py-3 last:pb-3"
              >
                <span>{max === null ? t("tierOpen", { min }) : t("tierRange", { min, max })}</span>
                <strong>{percent === null ? t("customQuote") : `${percent}%`}</strong>
              </li>
            ))}
          </ul>
          <label className="mt-[18px] flex cursor-pointer items-center justify-between gap-4 rounded-[14px] bg-admin-soft p-4">
            <span>
              <span className="block text-sm/[normal] font-bold">{t("stacking")}</span>
              <span className="mt-[3px] block text-[12px]/[normal] text-admin-muted">
                {t("stackingText")}
              </span>
            </span>
            <Switch aria-label={t("stacking")} {...form.register("discountStacking")} />
          </label>
          <div className="mt-[18px] flex justify-end">
            <SaveButton saving={isSubmitting} label={t("save")} />
          </div>
        </section>
      </div>
    </form>
  );
}
