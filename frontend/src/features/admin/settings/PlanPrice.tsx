"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { ControlField, controlClass, formatCourseDate } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus } from "@/features/auth/components/FormParts";
import { formatCents } from "@/lib/api/phase2";

import { addPlanPrice, getPlan, type Plan, type PlanResponse } from "./api";
import {
  dollarsToCents,
  phnomPenhDay,
  planPriceSchema,
  priceStatuses,
  type PlanPriceInput,
} from "./schema";
import { Field } from "./parts";

const TONE = { current: "success", scheduled: "warning", past: "neutral" } as const;

type Prices = PlanResponse["plan"];

/** A monthly price on the Pricing card. A new price applies from a date, so it is set in a dialog. */
export function PlanPrice({ kind }: { kind: Plan }) {
  const t = useTranslations("Admin.settings.price");
  const [plan, setPlan] = useState<Prices | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    getPlan(kind).then(
      (body) => active && setPlan(body.plan),
      (e) => active && errorStatus(e) !== 401 && setPlan("error"),
    );
    return () => {
      active = false;
    };
  }, [kind, attempt]);

  const loaded = plan && plan !== "error" ? plan : null;
  const statuses = loaded ? priceStatuses(loaded.prices, phnomPenhDay()) : [];
  const current = loaded?.prices[statuses.indexOf("current")];

  return (
    <Field
      id={`${kind}-price-now`}
      label={t(`label.${kind}`)}
      action={
        <button
          ref={buttonRef}
          type="button"
          aria-label={plan === "error" ? t("retry") : t(`set.${kind}`)}
          disabled={plan === null}
          className="cursor-pointer rounded-sm text-[12px] font-semibold text-admin-brand underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
          onClick={() => {
            if (plan === "error") {
              setPlan(null);
              setAttempt((n) => n + 1);
              return;
            }
            setSaved(false);
            setOpen(true);
          }}
        >
          {plan === "error" ? t("retry") : t("change")}
        </button>
      }
    >
      {(props) => (
        <>
          <input
            {...props}
            readOnly
            value={
              plan === null
                ? t("loading")
                : plan === "error"
                  ? t(`loadError.${kind}`)
                  : current
                    ? (current.priceCents / 100).toFixed(2)
                    : t("empty")
            }
          />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent
              closeLabel={t("close")}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                buttonRef.current?.focus();
              }}
            >
              <DialogHeader>
                <DialogTitle>{t(`title.${kind}`)}</DialogTitle>
                <DialogDescription>
                  {t(`text.${kind}`)} {t("formText")}
                </DialogDescription>
              </DialogHeader>
              {saved ? (
                <p
                  role="status"
                  className="rounded-[10px] bg-status-open-soft px-3 py-2 text-[13px] font-semibold text-status-open"
                >
                  {t("saved")}
                </p>
              ) : null}
              <ul>
                {loaded?.prices.map((price, i) => (
                  <li
                    key={price.effectiveFrom}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-admin-line py-2.5 text-[13px]"
                  >
                    <span>
                      <span className="font-bold tabular-nums">
                        {t("perMonth", { price: formatCents(price.priceCents) })}
                      </span>
                      <span className="block text-[12px] text-admin-muted">
                        {t("from", {
                          date: formatCourseDate(price.effectiveFrom),
                          name: price.createdBy.name,
                        })}
                      </span>
                    </span>
                    <StatusBadge tone={TONE[statuses[i]]}>{t(`status.${statuses[i]}`)}</StatusBadge>
                  </li>
                ))}
              </ul>
              <PriceForm
                kind={kind}
                onCancel={() => setOpen(false)}
                onStart={() => setSaved(false)}
                onSaved={(next) => {
                  setPlan(next);
                  setSaved(true);
                }}
              />
            </DialogContent>
          </Dialog>
        </>
      )}
    </Field>
  );
}

function PriceForm({
  kind,
  onStart,
  onSaved,
  onCancel,
}: {
  kind: Plan;
  onStart: () => void;
  onSaved: (plan: Prices) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Admin.settings.price");
  const [failure, setFailure] = useState<"forbidden" | "generic" | null>(null);
  const {
    register,
    reset,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PlanPriceInput>({ resolver: zodResolver(planPriceSchema) });

  async function onSubmit(values: PlanPriceInput) {
    setFailure(null);
    try {
      onSaved((await addPlanPrice(kind, values)).plan);
      // Empty fields, so a second click cannot post the same price again.
      reset({ priceCents: "" as unknown as number, effectiveFrom: "" });
    } catch (e) {
      if (applyFieldErrors(e, setError) || errorStatus(e) === 401) return;
      setFailure(errorStatus(e) === 403 ? "forbidden" : "generic");
    }
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        // The dialog is a portal inside the pricing form, so the event must stop here.
        e.stopPropagation();
        onStart();
        void handleSubmit(onSubmit)(e);
      }}
      className="mt-1"
    >
      {failure || errors.priceCents || errors.effectiveFrom ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
        >
          {t(`errors.${failure ?? "invalid"}`)}
        </p>
      ) : null}
      <div className="flex flex-col gap-4">
        <ControlField
          id="plan-price"
          label={t("amount")}
          error={errors.priceCents ? t("errors.priceInvalid") : undefined}
        >
          {(describedBy) => (
            <input
              id="plan-price"
              aria-describedby={describedBy}
              aria-invalid={errors.priceCents ? true : undefined}
              inputMode="decimal"
              className={controlClass}
              {...register("priceCents", { setValueAs: dollarsToCents })}
            />
          )}
        </ControlField>
        <ControlField
          id="plan-from"
          label={t("effectiveFrom")}
          error={errors.effectiveFrom ? t("errors.effectiveFromInvalid") : undefined}
        >
          {(describedBy) => (
            <input
              id="plan-from"
              aria-describedby={describedBy}
              aria-invalid={errors.effectiveFrom ? true : undefined}
              type="date"
              min={phnomPenhDay()}
              className={controlClass}
              {...register("effectiveFrom")}
            />
          )}
        </ControlField>
      </div>
      <DialogFooter className="mt-6">
        <Button type="button" variant="cancel" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? t("saving") : t("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}
