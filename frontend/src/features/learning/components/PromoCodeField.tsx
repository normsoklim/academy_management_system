"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getCheckout, type CheckoutOrder } from "@/features/checkout/api";
import { ApiError } from "@/lib/api/client";

import { orderCourse } from "../api";
import { price } from "../format";

type Paying = { payToken: string; order: CheckoutOrder };
type FieldError = "codeRequired" | "codeInvalid" | "codeNotForCourse" | "codeNotBetter" | "failed";
const BUTTON = "h-12 border-lms-control bg-white px-4 font-bold hover:border-lms-control";

const codeOf = (order: CheckoutOrder) =>
  order.quote.discounts.find((d) => d.applied && d.source === "code");

/** The discount code of a course order. The API checks it and sets the price. */
export function PromoCodeField({
  courseCode,
  paying,
  disabled,
  onBusy,
  onPaying,
  onNotice,
  onFree,
}: {
  courseCode: string;
  paying: Paying;
  /** A payment is being started on this order. */
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onPaying: (paying: Paying) => void;
  onNotice: (text: string) => void;
  /** Nothing is left to pay: the course is open. */
  onFree: () => void;
}) {
  const t = useTranslations("Learn.pay.promo");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<FieldError | null>(null);
  const applied = codeOf(paying.order);
  const input = useRef<HTMLInputElement>(null);
  const remove = useRef<HTMLButtonElement>(null);
  const shown = useRef(applied?.name);
  // The form and the applied code take each other's place, so the focus moves with them.
  useEffect(() => {
    if (shown.current !== applied?.name) (applied ? remove : input).current?.focus();
    shown.current = applied?.name;
  }, [applied]);

  async function send(code: string | null) {
    if (busy || disabled) return;
    setBusy(true);
    onBusy(true);
    setError(null);
    onNotice("");
    let ordered = false;
    try {
      const { payToken } = await orderCourse(courseCode, code);
      ordered = true;
      if (!payToken) return onFree();
      const { order } = await getCheckout(payToken);
      onPaying({ payToken, order });
      setValue("");
      const now = codeOf(order);
      const total = price(order.quote.totalCents);
      onNotice(now ? t("applied", { code: now.name, total }) : t("removed", { total }));
    } catch (e) {
      const body = e instanceof ApiError ? (e.body as { code?: string } | null) : null;
      const field = (body as { errors?: { promoCode?: FieldError } } | null)?.errors?.promoCode;
      // The old order may be closed by now: the page reads what is true.
      if (ordered) window.location.reload();
      else if (field) {
        setError(field);
        input.current?.focus();
      } else if (body?.code === "payment_started") {
        onNotice(t("paymentStarted"));
        try {
          const { payToken } = await orderCourse(courseCode);
          if (!payToken) return onFree();
          onPaying({ payToken, ...(await getCheckout(payToken)) });
        } catch {
          window.location.reload();
        }
      } else if (body?.code === "course_unavailable") onNotice(t("courseUnavailable"));
      else if (errorStatus(e) === 409 || errorStatus(e) === 404) window.location.reload();
      else setError("failed");
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  function apply(event: FormEvent) {
    event.preventDefault();
    if (value.trim()) return void send(value);
    setError("codeRequired");
    input.current?.focus();
  }

  const off = busy || disabled;
  return (
    <div className="mt-4 border-t border-lms-line pt-4">
      {applied ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 text-[15px] font-bold break-all text-lms-green">
            {applied.name} · −{price(applied.amountCents)}
          </p>
          <Button
            ref={remove}
            type="button"
            variant="outline"
            className={BUTTON}
            aria-disabled={off}
            aria-label={t("removeName", { code: applied.name })}
            onClick={() => void send(null)}
          >
            {t("remove")}
          </Button>
        </div>
      ) : (
        <form noValidate onSubmit={apply}>
          <label htmlFor="promo-code" className="text-sm font-semibold">
            {t("label")}
          </label>
          <div className="mt-1.5 flex gap-2">
            <Input
              ref={input}
              id="promo-code"
              className="h-12 min-w-0 uppercase"
              value={value}
              maxLength={40}
              autoComplete="off"
              readOnly={off}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "promo-error" : undefined}
              onChange={(e) => setValue(e.target.value)}
            />
            <Button type="submit" variant="outline" className={BUTTON} aria-disabled={off}>
              {t(busy ? "applying" : "apply")}
            </Button>
          </div>
        </form>
      )}
      {error ? (
        <p id="promo-error" role="alert" className="mt-2 text-sm text-destructive">
          {t(error)}
        </p>
      ) : null}
    </div>
  );
}
