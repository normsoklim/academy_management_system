"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, useWatch, type FieldErrors } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { CATEGORY_CODES } from "@/components/ui/category-badge";
import { controlClass, ControlField } from "@/features/admin/courses/CourseParts";
import { getStudioCourses, type StudioCourse } from "@/features/admin/online-courses/api";
import { isoToLocalInput } from "@/features/admin/courses/schema";
import { applyFieldErrors, errorStatus } from "@/features/auth/components/FormParts";
import { getAdminCourses, type AdminCourse } from "@/lib/api/client";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE, ADMIN_PANEL, AdminPageHeader } from "../components/AdminPage";
import { createPromotion, getPromotion, updatePromotion, type Promotion } from "./api";
import { LoadError } from "./LoadError";
import {
  courseChoices,
  coversOnline,
  DEFAULT_TIERS,
  PROMOTION_TYPES,
  promotionSchema,
  type PromotionFormValues,
  type PromotionInput,
} from "./schema";

type Loaded = {
  attempt: number;
  data?: { courses: AdminCourse[]; online: StudioCourse[]; promotion?: Promotion };
  failure?: "notFound" | "generic";
};

export function PromotionEditor({ id }: { id?: string }) {
  const t = useTranslations("Admin");
  const tp = useTranslations("Admin.promotions");
  const role = useSession().user?.role;
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAdminCourses(),
      id ? getPromotion(id) : null,
      features.lms ? getStudioCourses() : { courses: [] },
    ]).then(
      ([{ courses }, one, { courses: online }]) =>
        active && setLoaded({ attempt, data: { courses, online, promotion: one?.promotion } }),
      (e) =>
        active &&
        errorStatus(e) !== 401 &&
        setLoaded({ attempt, failure: errorStatus(e) === 404 ? "notFound" : "generic" }),
    );
    return () => {
      active = false;
      // Next.js keeps this page while it is hidden. An old form must never come back: saving it
      // would switch a paused discount on again.
      setLoaded(null);
    };
  }, [attempt, id]);

  const current = loaded?.attempt === attempt ? loaded : null;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.promotions")}
        subtitle={id ? tp("form.editTitle") : tp("form.newTitle")}
        actions={
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <NextLink href="/admin/promotions/automatic">{tp("form.back")}</NextLink>
          </Button>
        }
      />
      {current?.failure === "notFound" ? (
        <LoadError title={tp("form.notFoundTitle")} text={tp("form.notFoundText")} retry="" />
      ) : current?.failure ? (
        <LoadError
          title={tp("loadErrorTitle")}
          text={tp("loadErrorText")}
          retry={tp("retry")}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      ) : !current?.data ? (
        <div role="status" className={cn(ADMIN_PANEL, "max-w-3xl animate-pulse p-6")}>
          <span className="text-sm text-admin-muted">{tp("form.loading")}</span>
        </div>
      ) : role && can(role, "promotions.manage") ? (
        <PromotionForm {...current.data} />
      ) : null}
    </section>
  );
}

const numberOrNull = (value: unknown) =>
  value === "" || value === null || value === undefined ? null : Number(value);

/** In screen order: the first of these with an error gets the focus. */
const FOCUS_ORDER = [
  "type",
  "name",
  "percentOff",
  "tiers.0.minAttendees",
  "startsAt",
  "endsAt",
  "categories",
  "courseCodes",
  "freeCourseCodes",
  "maxUses",
] as const;

function PromotionForm({
  courses,
  online,
  promotion,
}: {
  courses: AdminCourse[];
  online: StudioCourse[];
  promotion?: Promotion;
}) {
  const tp = useTranslations("Admin.promotions");
  const router = useRouter();
  const [failure, setFailure] = useState<"typeLocked" | "generic" | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<PromotionFormValues, unknown, PromotionInput>({
    resolver: zodResolver(promotionSchema),
    // The checkboxes register first, so the default would skip the fields above them.
    shouldFocusError: false,
    defaultValues: promotion
      ? {
          ...promotion,
          percentOff: promotion.percentOff ?? 20,
          tiers: promotion.tiers ?? DEFAULT_TIERS,
          startsAt: isoToLocalInput(promotion.startsAt),
          endsAt: isoToLocalInput(promotion.endsAt),
        }
      : {
          type: "early_bird",
          name: "",
          percentOff: 20,
          tiers: DEFAULT_TIERS,
          startsAt: "",
          endsAt: "",
          courseCodes: [],
          categories: [],
          freeCourseCodes: [],
          maxUses: null,
          enabled: true,
        },
  });
  const tiers = useFieldArray({ control, name: "tiers" });
  const type = useWatch({ control, name: "type" });

  const error = (field: keyof PromotionFormValues) => {
    const key = errors[field]?.message ?? errors[field]?.root?.message;
    return key ? tp(`errors.${key as "nameRequired"}`) : undefined;
  };
  const invalid = (field: keyof PromotionFormValues, describedBy?: string) => ({
    "aria-invalid": error(field) ? (true as const) : undefined,
    "aria-describedby": describedBy,
  });

  async function onSubmit(values: PromotionInput) {
    setFailure(null);
    try {
      const saved = promotion
        ? await updatePromotion(promotion.id, values)
        : await createPromotion(values);
      router.push(`/admin/promotions/automatic?saved=${encodeURIComponent(saved.promotion.id)}`);
    } catch (e) {
      if (applyFieldErrors(e, setError) || errorStatus(e) === 401) return;
      setFailure(errorStatus(e) === 409 ? "typeLocked" : "generic");
    }
  }

  function onInvalid(found: FieldErrors<PromotionFormValues>) {
    const first = FOCUS_ORDER.find((name) => found[name.split(".")[0] as keyof typeof found]);
    if (first) setFocus(first);
  }

  const checks = (
    field: "categories" | "courseCodes" | "freeCourseCodes",
    legend: string,
    options: { value: string; label: string }[],
    hint?: string,
  ) => (
    <fieldset
      aria-describedby={
        [hint && `${field}-hint`, error(field) && `${field}-error`].filter(Boolean).join(" ") ||
        undefined
      }
    >
      <legend className="mb-1.5 text-[12px] font-bold">{legend}</legend>
      <div
        className={cn(
          "flex gap-x-4 gap-y-2 rounded-md border border-admin-control bg-[#faf9f7] p-3 text-[13px]",
          field === "categories" ? "flex-wrap" : "max-h-48 flex-col overflow-y-auto",
        )}
      >
        {options.map((option) => (
          <label key={option.value} className="flex items-start gap-2">
            <input
              type="checkbox"
              value={option.value}
              className="mt-0.5 size-4 shrink-0 accent-[#252422]"
              {...register(field, field === "categories" ? { deps: ["courseCodes"] } : {})}
            />
            {option.label}
          </label>
        ))}
      </div>
      {hint ? (
        <p id={`${field}-hint`} className="mt-1.5 text-xs text-admin-muted">
          {hint}
        </p>
      ) : null}
      {error(field) ? (
        <p id={`${field}-error`} role="alert" className="mt-1.5 text-sm text-destructive">
          {error(field)}
        </p>
      ) : null}
    </fieldset>
  );
  const saved = [...(promotion?.courseCodes ?? []), ...(promotion?.freeCourseCodes ?? [])];
  const isOnline = (code: string) => online.some((c) => c.code === code);
  const courseOptions = courseChoices(
    courses,
    saved.filter((code) => !isOnline(code)),
  ).map(({ code, course }) => {
    const label = course ? `${code} · ${course.title}` : code;
    const unpublished = course && course.status !== "published";
    return { value: code, label: unpublished ? tp("form.notPublished", { course: label }) : label };
  });
  const onlineOptions = coversOnline(type)
    ? online.map((c) => ({
        value: c.code,
        label: `${c.code} · ${c.title} (${tp("form.onlineCourse")})`,
      }))
    : [];

  return (
    <form
      noValidate
      onSubmit={(e) => void handleSubmit(onSubmit, onInvalid)(e)}
      className={cn(ADMIN_PANEL, "flex max-w-3xl flex-col gap-4 p-5 md:p-6")}
    >
      {failure || Object.keys(errors).length ? (
        <p
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
        >
          {failure ? tp(`form.${failure}`) : tp("form.fix")}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <ControlField id="pr-type" label={tp("form.type")} error={error("type")}>
          {(describedBy) =>
            promotion ? (
              // The type cannot change after creation.
              <input
                id="pr-type"
                readOnly
                className={cn(controlClass, "opacity-70")}
                value={tp(`type.${promotion.type}`)}
              />
            ) : (
              <select
                id="pr-type"
                className={controlClass}
                {...invalid("type", describedBy)}
                {...register("type", {
                  // A hidden checkbox keeps its tick, and the API would refuse the code.
                  onChange: () => {
                    if (!coversOnline(getValues("type")))
                      setValue(
                        "courseCodes",
                        getValues("courseCodes").filter((code) => !isOnline(code)),
                      );
                  },
                })}
              >
                {PROMOTION_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {tp(`type.${value}`)}
                  </option>
                ))}
              </select>
            )
          }
        </ControlField>
        <ControlField id="pr-name" label={tp("form.name")} required error={error("name")}>
          {(describedBy) => (
            <input
              id="pr-name"
              className={controlClass}
              aria-required="true"
              {...invalid("name", describedBy)}
              {...register("name")}
            />
          )}
        </ControlField>
      </div>

      {type === "early_bird" ? (
        <ControlField id="pr-percent" label={tp("form.percent")} error={error("percentOff")}>
          {(describedBy) => (
            <input
              id="pr-percent"
              type="number"
              min={1}
              max={99}
              className={controlClass}
              {...invalid("percentOff", describedBy)}
              {...register("percentOff", { setValueAs: numberOrNull })}
            />
          )}
        </ControlField>
      ) : type === "fifty_off" ? (
        <p className="text-[13px] text-admin-muted">{tp("form.fiftyHint")}</p>
      ) : type === "buy_one_get_one" ? (
        <p className="text-[13px] text-admin-muted">{tp("form.bogoHint")}</p>
      ) : (
        <fieldset aria-describedby="tiers-hint">
          <legend className="mb-1.5 text-[12px] font-bold">{tp("form.tiers")}</legend>
          <div className="flex flex-col gap-2">
            {tiers.fields.map((tier, i) => (
              <div key={tier.id} className="flex items-end gap-2">
                {(["minAttendees", "maxAttendees", "percentOff"] as const).map((part) => (
                  <label key={part} className="min-w-0 flex-1 text-[11px] text-admin-muted">
                    {tp(`form.tier.${part}`)}
                    <input
                      type="number"
                      className={controlClass}
                      aria-invalid={error("tiers") ? true : undefined}
                      {...register(`tiers.${i}.${part}`, { setValueAs: numberOrNull })}
                    />
                  </label>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  className={cn(ADMIN_BTN_OUTLINE, "h-11 px-3")}
                  aria-label={tp("form.removeTier", { number: i + 1 })}
                  onClick={() => tiers.remove(i)}
                >
                  ×
                </Button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn(ADMIN_BTN_OUTLINE, "mt-2")}
            onClick={() =>
              tiers.append({ minAttendees: null, maxAttendees: null, percentOff: null })
            }
          >
            {tp("form.addTier")}
          </Button>
          <p id="tiers-hint" className="mt-1.5 text-xs text-admin-muted">
            {tp("form.tiersHint")}
          </p>
          {error("tiers") ? (
            <p role="alert" className="mt-1.5 text-sm text-destructive">
              {error("tiers")}
            </p>
          ) : null}
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(["startsAt", "endsAt"] as const).map((field) => (
          <ControlField
            key={field}
            id={`pr-${field}`}
            label={tp(`form.${field}`)}
            required
            error={error(field)}
          >
            {(describedBy) => (
              <input
                id={`pr-${field}`}
                type="datetime-local"
                className={controlClass}
                aria-required="true"
                {...invalid(field, describedBy)}
                {...register(field, field === "startsAt" ? { deps: ["endsAt"] } : {})}
              />
            )}
          </ControlField>
        ))}
      </div>

      {checks(
        "categories",
        tp("form.categories"),
        CATEGORY_CODES.map((c) => ({ value: c, label: c })),
      )}
      {checks(
        "courseCodes",
        tp("form.courses"),
        [...courseOptions, ...onlineOptions],
        onlineOptions.length ? tp("form.onlineHint") : undefined,
      )}
      {type === "buy_one_get_one"
        ? checks("freeCourseCodes", tp("form.freeCourses"), courseOptions)
        : null}

      <ControlField
        id="pr-max"
        label={tp("form.maxUses")}
        hint={tp("form.maxUsesHint")}
        error={error("maxUses")}
      >
        {(describedBy) => (
          <input
            id="pr-max"
            type="number"
            min={1}
            className={controlClass}
            {...invalid("maxUses", describedBy)}
            {...register("maxUses", { setValueAs: numberOrNull })}
          />
        )}
      </ControlField>
      <label className="flex items-center gap-2 text-[13px] font-semibold">
        <input type="checkbox" className="size-4 accent-[#252422]" {...register("enabled")} />
        {tp("form.enabled")}
      </label>

      <div className="flex flex-wrap justify-end gap-2">
        <Button asChild variant="cancel">
          <NextLink href="/admin/promotions/automatic">{tp("form.cancel")}</NextLink>
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? tp("form.saving") : tp("form.save")}
        </Button>
      </div>
    </form>
  );
}
