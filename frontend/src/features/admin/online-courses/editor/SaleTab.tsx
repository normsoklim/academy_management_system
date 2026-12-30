import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/admin/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ControlField, controlClass } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_PRIMARY, ADMIN_PANEL } from "../../components/AdminPage";
import { useLeaveGuard } from "../../components/useLeaveGuard";
import { saveSale, type CourseSale, type StudioCourseDetail } from "../api";
import { saleFormSchema } from "./schema";

export function SaleTab({
  course,
  onSaved,
}: {
  course: StudioCourseDetail;
  onSaved: (course: StudioCourseDetail) => void;
}) {
  const t = useTranslations("Admin.courseEditor.sale");
  const { sale, canEditSale } = course;
  const preview = course.modules.flatMap((m) => m.steps).find((s) => s.id === sale.freePreview);
  const free = ["preview", preview?.title ?? sale.freePreview ?? t("none")] as const;
  const rows = canEditSale
    ? [free]
    : [
        ["price", formatCents(sale.priceCents)] as const,
        ["access", t(sale.accessPeriod.unit, { count: sale.accessPeriod.count })] as const,
        ["pass", t(sale.passEligible ? "included" : "notIncluded")] as const,
        free,
      ];

  return (
    <section className={cn(ADMIN_PANEL, "max-w-3xl rounded-[20px] p-4 sm:p-7")}>
      <h2 className="text-[22px] font-bold">{t("title")}</h2>
      <p className="mt-2 text-admin-muted">{t(canEditSale ? "form.intro" : "adminOnly")}</p>
      {canEditSale ? (
        <SaleForm
          code={course.code}
          published={course.availability === "published"}
          sale={sale}
          onSaved={onSaved}
        />
      ) : null}
      <dl className="mt-5">
        {rows.map(([key, value]) => (
          <div
            key={key}
            className="grid gap-1 border-t border-admin-line py-4 sm:grid-cols-[240px_minmax(0,1fr)]"
          >
            <dt className="text-admin-muted">{t(key)}</dt>
            <dd className="font-bold break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const typed = ({ priceCents, accessPeriod, passEligible }: CourseSale) => ({
  price: (priceCents / 100).toFixed(2),
  count: String(accessPeriod.count),
  unit: accessPeriod.unit,
  passEligible,
});

/** What the form's schema gives, as the API takes it. */
export const toSale = ({
  price,
  count,
  unit,
  passEligible,
}: z.output<typeof saleFormSchema>): CourseSale => ({
  priceCents: price,
  accessPeriod: { count, unit },
  passEligible,
});

function SaleForm({
  code,
  published,
  sale,
  onSaved,
}: {
  code: string;
  /** Learners can find the course now. */
  published: boolean;
  sale: CourseSale;
  onSaved: (course: StudioCourseDetail) => void;
}) {
  const t = useTranslations("Admin.courseEditor.sale.form");
  const tEditor = useTranslations("Admin.courseEditor");
  const [result, setResult] = useState<"saved" | "forbidden" | "generic">();
  const {
    register,
    reset,
    control,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<z.input<typeof saleFormSchema>, unknown, z.output<typeof saleFormSchema>>({
    resolver: zodResolver(saleFormSchema),
    defaultValues: typed(sale),
  });
  const inPass = useWatch({ control, name: "passEligible" });
  useLeaveGuard(isDirty, tEditor("leave"));

  const submit = handleSubmit(async (values) => {
    setResult(undefined);
    try {
      const { course } = await saveSale(code, toSale(values));
      reset(typed(course.sale));
      onSaved(course);
      setResult("saved");
    } catch (e) {
      if (errorStatus(e) !== 401) setResult(errorStatus(e) === 403 ? "forbidden" : "generic");
    }
  });

  return (
    <form
      noValidate
      className="mt-5"
      onChange={() => setResult(undefined)}
      onSubmit={(e) => {
        e.preventDefault();
        if (isDirty && !isSubmitting) void submit(e);
      }}
    >
      <div className="grid items-start gap-5 sm:grid-cols-3">
        <ControlField
          id="sale-price"
          label={t("price")}
          error={errors.price ? t("errors.priceInvalid") : undefined}
        >
          {(describedBy) => (
            <input
              id="sale-price"
              inputMode="decimal"
              aria-describedby={describedBy}
              aria-invalid={errors.price ? true : undefined}
              className={controlClass}
              {...register("price")}
            />
          )}
        </ControlField>
        <ControlField
          id="sale-count"
          label={t("count")}
          error={errors.count ? t("errors.countInvalid") : undefined}
        >
          {(describedBy) => (
            <input
              id="sale-count"
              inputMode="numeric"
              aria-describedby={`sale-count-about ${describedBy ?? ""}`}
              aria-invalid={errors.count ? true : undefined}
              className={controlClass}
              {...register("count")}
            />
          )}
        </ControlField>
        <ControlField id="sale-unit" label={t("unit")}>
          {() => (
            <select id="sale-unit" className={controlClass} {...register("unit")}>
              <option value="month">{t("month")}</option>
              <option value="day">{t("day")}</option>
            </select>
          )}
        </ControlField>
      </div>
      <p id="sale-count-about" className="mt-2 text-[12px] leading-relaxed text-admin-muted">
        {t("countHint")}
      </p>
      <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3">
        <Checkbox className="size-[22px]" {...register("passEligible")} />
        {t("pass")}
      </label>
      <p role="status" className="text-sm font-semibold text-admin-warn-text">
        {sale.passEligible && !inPass ? t("passOff") : null}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          variant="outline"
          className={cn(ADMIN_BTN_PRIMARY, "aria-disabled:opacity-50")}
          // Not `disabled`, which would drop focus while it saves.
          aria-disabled={!isDirty || isSubmitting}
        >
          {t(isSubmitting ? "saving" : "save")}
        </Button>
        <p role="status" className="text-sm font-semibold text-status-open">
          {result === "saved" ? t(published ? "saved" : "savedOffline") : null}
        </p>
      </div>
      {result && result !== "saved" ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-destructive">
          {t(`errors.${result}`)}
        </p>
      ) : null}
    </form>
  );
}
