"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { useForm, useWatch } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ControlField, controlClass } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus, Field } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { formatCents, type AdminPayment, type AdminPaymentDetail } from "@/lib/api/phase2";
import { can } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";

import { refundPayment, verifyPayment } from "./api";
import {
  parseCents,
  refundFormSchema,
  rejectFormSchema,
  type RefundForm,
  type RejectForm,
  type VerifyRequest,
} from "./schema";

const FAILURES = [
  "invalid_status",
  "course_full",
  "already_paid",
  "batch_cancelled",
  "payment_not_found",
  "provider_refund_unavailable",
  "provider_unavailable",
  "forbidden",
] as const;
type Failure = (typeof FAILURES)[number] | "generic";

function failureOf(e: unknown): Failure {
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
  return FAILURES.find((f) => f === code) ?? "generic";
}

function useErrorText() {
  const t = useTranslations("Admin.payments.errors");
  return (key: string | undefined) =>
    key ? t(t.has(key as "generic") ? (key as "generic") : "generic") : undefined;
}

function Failed({ failure }: { failure: Failure | null }) {
  const t = useTranslations("Admin.payments.errors");
  return failure ? (
    <p
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 p-3 text-[13px] font-semibold text-destructive"
    >
      {t(failure)}
    </p>
  ) : null;
}

export type DoneKind = "approved" | "rejected" | "refunded";
export type ActionProps = {
  /** A queue row can be verified or rejected; a refund needs the detail. */
  payment: AdminPayment | AdminPaymentDetail;
  /** Draws the result; focus then moves to `noticeRef`. */
  onDone: (payment: AdminPaymentDetail, kind: DoneKind) => void;
  /** Called after a dialog with a failed request closes, because the data may be out of date. */
  onStale: () => void;
  noticeRef: RefObject<HTMLElement | null>;
};

type BodyProps = {
  payment: AdminPayment | AdminPaymentDetail;
  run: (request: () => Promise<{ payment: AdminPaymentDetail }>) => Promise<unknown>;
  busy: boolean;
  close: () => void;
};

/** A button with its dialog. The body mounts on each open, so it starts clean. */
function ActionDialog({
  label,
  variant,
  className,
  title,
  description,
  kind,
  onDone,
  onStale,
  noticeRef,
  payment,
}: ActionProps & {
  label: string;
  variant?: "outline" | "destructive";
  className?: string;
  title: string;
  description: string;
  kind: DoneKind;
}) {
  const t = useTranslations("Admin.payments.actions");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const done = useRef(false);

  function change(next: boolean) {
    if (busy) return;
    if (!next && failure) onStale();
    setFailure(null);
    setOpen(next);
  }

  /** Field errors are thrown back to the form; anything else shows above it. */
  async function run(request: () => Promise<{ payment: AdminPaymentDetail }>) {
    setFailure(null);
    setBusy(true);
    try {
      const { payment } = await request();
      done.current = true;
      flushSync(() => {
        setBusy(false);
        setOpen(false);
        onDone(payment, kind);
      });
    } catch (e) {
      setBusy(false);
      if (errorStatus(e) === 401) return;
      if (e instanceof ApiError && e.status === 400 && (e.body as { errors?: unknown })?.errors)
        return e;
      setFailure(failureOf(e));
    }
  }

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        variant={variant}
        className={className}
        onClick={() => {
          done.current = false;
          change(true);
        }}
      >
        {label}
        <span className="sr-only"> {payment.id}</span>
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent
          closeLabel={t("close")}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            (done.current ? noticeRef.current : trigger.current)?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Failed failure={failure} />
          {kind === "approved" ? (
            <Footer
              busy={busy}
              close={() => change(false)}
              confirm={t("verify")}
              onConfirm={() => void run(() => verifyPayment(payment.id, { decision: "approve" }))}
            />
          ) : kind === "rejected" ? (
            <RejectFields payment={payment} run={run} busy={busy} close={() => change(false)} />
          ) : "quote" in payment ? (
            <RefundFields payment={payment} run={run} busy={busy} close={() => change(false)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Footer({
  busy,
  close,
  confirm,
  destructive,
  onConfirm,
}: {
  busy: boolean;
  close: () => void;
  confirm: string;
  destructive?: boolean;
  /** Without it the button submits the form. */
  onConfirm?: () => void;
}) {
  const t = useTranslations("Admin.payments.actions");
  return (
    <DialogFooter className="mt-4">
      <Button type="button" variant="cancel" disabled={busy} onClick={close}>
        {t("cancel")}
      </Button>
      <Button
        type={onConfirm ? "button" : "submit"}
        variant={destructive ? "destructive" : "default"}
        disabled={busy}
        onClick={onConfirm}
      >
        {busy ? t("saving") : confirm}
      </Button>
    </DialogFooter>
  );
}

/** What arrived, from a detail or from a list row. */
function receivedOf(p: AdminPayment | AdminPaymentDetail) {
  if ("received" in p) return p.received;
  return p.receivedCents === null
    ? null
    : { amount: (p.receivedCents / 100).toFixed(2), currency: "USD" };
}

function RejectFields({ payment, busy, close, run }: BodyProps) {
  const t = useTranslations("Admin.payments.actions");
  const errorText = useErrorText();
  // Always offered: `received` is usually null for a bank transfer that still has to be sent back.
  const required = receivedOf(payment) !== null && payment.status === "under_review";
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RejectForm>({
    resolver: zodResolver(rejectFormSchema(required)),
    defaultValues: { reason: "", returnReference: "" },
  });

  async function submit({ reason, returnReference }: RejectForm) {
    const body: VerifyRequest = {
      decision: "reject",
      reason,
      ...(returnReference ? { returnReference } : {}),
    };
    applyFieldErrors(await run(() => verifyPayment(payment.id, body)), setError);
  }

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(submit)(e)} className="flex flex-col gap-4">
      <ControlField
        id="reject-reason"
        label={t("reason")}
        required
        hint={t("rejectReasonHint")}
        error={errorText(errors.reason?.message)}
      >
        {(describedBy) => (
          <textarea
            id="reject-reason"
            rows={3}
            aria-required="true"
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={describedBy}
            className={`${controlClass} h-auto py-2.5`}
            {...register("reason")}
          />
        )}
      </ControlField>
      <ControlField
        id="reject-return"
        label={t("returnReference")}
        required={required}
        hint={required ? undefined : t("returnReferenceHint")}
        error={errorText(errors.returnReference?.message)}
      >
        {(describedBy) => (
          <input
            id="reject-return"
            aria-required={required || undefined}
            aria-invalid={errors.returnReference ? true : undefined}
            aria-describedby={describedBy}
            className={controlClass}
            {...register("returnReference")}
          />
        )}
      </ControlField>
      <Footer busy={busy} close={close} confirm={t("reject")} destructive />
    </form>
  );
}

function RefundFields({ payment, busy, close, run }: BodyProps & { payment: AdminPaymentDetail }) {
  const t = useTranslations("Admin.payments.actions");
  const errorText = useErrorText();
  // One key per opened dialog, so a retry cannot refund twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const active = payment.enrollments.filter((e) => e.status !== "cancelled");
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<RefundForm>({
    resolver: zodResolver(refundFormSchema),
    defaultValues: {
      amount: payment.policyRefundCents ? (payment.policyRefundCents / 100).toFixed(2) : "",
      reason: "",
      method: payment.providerRefundAvailable ? "provider" : "manual",
      manualReference: "",
      // The refund that is due is for the seats already cancelled.
      cancelReferences: payment.refundDue
        ? payment.enrollments.filter((e) => e.status === "cancelled").map((e) => e.reference)
        : [],
    },
  });
  const method = useWatch({ control, name: "method" });

  async function submit(values: RefundForm) {
    const amountCents = parseCents(values.amount);
    if (amountCents === null) return;
    const error = await run(() =>
      refundPayment(
        payment.id,
        {
          amountCents,
          reason: values.reason,
          method: values.method,
          ...(values.method === "manual" ? { manualReference: values.manualReference } : {}),
          ...(values.cancelReferences.length ? { cancelReferences: values.cancelReferences } : {}),
        },
        idempotencyKey,
      ),
    );
    if (!(error instanceof ApiError)) return;
    const fields = (error.body as { errors: Record<string, string> }).errors;
    for (const [field, message] of Object.entries(fields))
      setError(
        field === "amountCents" ? "amount" : (field as keyof RefundForm),
        { message },
        { shouldFocus: true },
      );
  }

  return (
    <form noValidate onSubmit={(e) => void handleSubmit(submit)(e)} className="flex flex-col gap-4">
      <div>
        <Field
          id="refund-amount"
          label={t("amount")}
          required
          inputMode="decimal"
          autoComplete="off"
          error={errorText(errors.amount?.message)}
          inputClassName={controlClass}
          {...register("amount")}
        />
        <p className="mt-1.5 text-[12px] text-admin-muted">
          {t("amountHint", {
            refundable: formatCents(payment.refundableCents),
            policy: formatCents(payment.policyRefundCents),
          })}
        </p>
      </div>
      <ControlField
        id="refund-reason"
        label={t("reason")}
        required
        error={errorText(errors.reason?.message)}
      >
        {(describedBy) => (
          <textarea
            id="refund-reason"
            rows={3}
            aria-required="true"
            aria-invalid={errors.reason ? true : undefined}
            aria-describedby={describedBy}
            className={`${controlClass} h-auto py-2.5`}
            {...register("reason")}
          />
        )}
      </ControlField>
      <ControlField
        id="refund-method"
        label={t("method")}
        error={errorText(errors.method?.message)}
      >
        {(describedBy) => (
          <select
            id="refund-method"
            aria-describedby={describedBy}
            className={controlClass}
            {...register("method")}
          >
            {payment.providerRefundAvailable ? (
              <option value="provider">{t("methodProvider")}</option>
            ) : null}
            <option value="manual">{t("methodManual")}</option>
          </select>
        )}
      </ControlField>
      {method === "manual" ? (
        <Field
          id="refund-reference"
          label={t("manualReference")}
          required
          error={errorText(errors.manualReference?.message)}
          inputClassName={controlClass}
          {...register("manualReference")}
        />
      ) : null}
      {payment.type === "group" && active.length > 0 ? (
        <fieldset aria-describedby="refund-cancel-hint">
          <legend className="text-[12px] font-bold text-admin-ink">{t("cancelReferences")}</legend>
          <p id="refund-cancel-hint" className="mt-1 text-[12px] text-admin-muted">
            {t("cancelHint")}
          </p>
          {payment.enrollments.map((e) => (
            <label key={e.reference} className="mt-2 flex items-center gap-2 text-[13px]">
              <input
                type="checkbox"
                value={e.reference}
                className="size-4"
                {...register("cancelReferences")}
              />
              <span className="font-mono">{e.reference}</span> {e.name}
              {e.status === "cancelled" ? (
                <span className="text-admin-muted">{t("alreadyCancelled")}</span>
              ) : null}
            </label>
          ))}
          {errors.cancelReferences ? (
            <p role="alert" className="mt-1.5 text-sm text-destructive">
              {errorText(errors.cancelReferences.message)}
            </p>
          ) : null}
        </fieldset>
      ) : null}
      <Footer busy={busy} close={close} confirm={t("refundConfirm")} destructive />
    </form>
  );
}

/** Verify, reject and refund for one payment. Only the Accountant gets buttons. */
export function PaymentActions({ payment, ...props }: ActionProps) {
  const t = useTranslations("Admin.payments.actions");
  const role = useSession().user?.role;
  if (!role || !can(role, "finance.manage")) return null;
  const values = {
    id: payment.id,
    name: payment.payerName,
    amount: formatCents(payment.amountCents),
  };

  // Said at the point of decision, so a short payment is not approved unnoticed.
  const amounts = receivedOf(payment);
  const received = amounts
    ? ` ${t("receivedText", amounts)}`
    : payment.status === "under_review"
      ? ` ${t("receivedUnknown")}`
      : "";

  if (payment.status === "pending_verification" || payment.status === "under_review") {
    return (
      <>
        <ActionDialog
          {...props}
          payment={payment}
          kind="approved"
          label={t("verify")}
          title={t("verifyTitle")}
          description={t("verifyText", values) + received}
        />
        <ActionDialog
          {...props}
          payment={payment}
          kind="rejected"
          variant="outline"
          className="text-[#b91c1c] hover:text-[#b91c1c]"
          label={t("reject")}
          title={t("rejectTitle")}
          description={t("rejectText", values) + received}
        />
      </>
    );
  }

  const refundable = payment.status === "paid" || payment.status === "partially_refunded";
  if (!("quote" in payment) || !refundable || payment.refundableCents <= 0) return null;
  return (
    <ActionDialog
      {...props}
      payment={payment}
      kind="refunded"
      variant="outline"
      label={t("refund")}
      title={t("refundTitle")}
      description={t("refundText", values)}
    />
  );
}
