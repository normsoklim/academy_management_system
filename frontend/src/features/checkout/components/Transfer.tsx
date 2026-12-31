"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Field } from "@/features/auth/components/FormParts";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { ApiError } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";

import { getCheckout, submitTransfer, uploadPaymentProof, type CheckoutOrder } from "../api";
import { PROOF_TYPES, transferFormSchema, type TransferForm } from "../schema";
import { Deadline, Failure, Heading, type HeadingRef } from "./parts";
import { statusOf, useStartPayment } from "./useStartPayment";

export function Transfer({
  payToken,
  order,
  onOrder,
  headingRef,
  onSending,
}: {
  payToken: string;
  order: CheckoutOrder;
  onOrder: (order: CheckoutOrder) => void;
  headingRef: HeadingRef;
  /** For a page with its own method buttons: changing the method now would drop this transfer. */
  onSending?: (sending: boolean) => void;
}) {
  const t = useTranslations("Checkout");
  const payment = order.payment!;
  const bank = payment.bankAccount!;
  const { busy, failure, start } = useStartPayment(payToken, onOrder);
  const [copied, setCopied] = useState<string | null>(null);
  const [problem, setProblem] = useState<"upload" | "generic" | null>(null);
  const sending = useRef(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TransferForm>({
    resolver: zodResolver(transferFormSchema),
    defaultValues: { transferReference: "" },
  });
  const errorText = (key?: string) =>
    key
      ? t(
          `transfer.errors.${key as "transferReferenceRequired" | "transferReferenceTooLong" | "proofInvalid"}`,
        )
      : undefined;

  async function copy(label: string, value: string) {
    setCopied(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(t("transfer.copied", { field: label }));
    } catch {
      setCopied(t("transfer.copyFailed"));
    }
  }

  /** The order changed under us (decided, expired, switched): show what is true now. */
  async function refresh(e: unknown) {
    const fresh =
      statusOf(e) === 409 || statusOf(e) === 404
        ? await getCheckout(payToken).catch(() => null)
        : null;
    if (fresh) onOrder(fresh.order);
    return fresh !== null;
  }

  async function send({ transferReference, proof }: TransferForm) {
    if (sending.current) return;
    sending.current = true;
    onSending?.(true);
    setProblem(null);
    const file = proof?.[0];
    let proofKey: string | undefined;
    try {
      if (file) proofKey = await uploadPaymentProof(payToken, file);
    } catch (e) {
      sending.current = false;
      onSending?.(false);
      if (e instanceof ApiError && (e.body as { code?: string } | null)?.code === "proof_invalid")
        setError("proof", { message: "proofInvalid" }, { shouldFocus: true });
      else if (!(await refresh(e))) setProblem("upload");
      return;
    }
    try {
      onOrder((await submitTransfer({ payToken, transferReference, proofKey })).order);
    } catch (e) {
      const fields =
        statusOf(e) === 400
          ? ((e as ApiError).body as { errors?: Record<string, string> } | null)?.errors
          : undefined;
      if (fields?.transferReference)
        setError("transferReference", { message: fields.transferReference }, { shouldFocus: true });
      else if (fields?.proofKey) setError("proof", { message: fields.proofKey });
      else if (!(await refresh(e))) setProblem("generic");
    }
    sending.current = false;
    onSending?.(false);
  }

  const rows = [
    ["bankName", bank.bankName],
    ["accountName", bank.accountName],
    ["accountNumber", bank.accountNumber],
    ["paymentId", payment.id],
  ] as const;

  return (
    <>
      <Heading headingRef={headingRef}>{t("transfer.title")}</Heading>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("transfer.text")}</p>
      {order.payBy ? (
        <Deadline
          at={order.payBy}
          message={(time) =>
            order.type === "enrollment" || order.type === "group"
              ? t("transfer.heldUntil", { time })
              : t("start.payBy", { time })
          }
        />
      ) : null}

      <p className="mt-6 text-sm font-semibold">{t("transfer.amount")}</p>
      <p className="text-3xl font-bold">{formatCents(payment.amountCents)}</p>
      <dl className="mt-4 divide-y divide-border rounded-2xl border border-border">
        {rows.map(([key, value]) => (
          <div key={key} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{t(`transfer.${key}`)}</dt>
              <dd className="mt-0.5 font-bold break-words">{value}</dd>
            </div>
            <dd>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void copy(t(`transfer.${key}`), value)}
              >
                <CopyIcon aria-hidden="true" />
                {t("transfer.copy")}
                <span className="sr-only">: {t(`transfer.${key}`)}</span>
              </Button>
            </dd>
          </div>
        ))}
      </dl>
      <p role="status" className="mt-2 text-xs font-semibold empty:hidden">
        {copied}
      </p>
      <p className="mt-3 text-sm leading-relaxed">{t("transfer.note", { id: payment.id })}</p>

      <form
        noValidate
        onSubmit={(e) => void handleSubmit(send)(e)}
        className="mt-6 flex flex-col gap-4 border-t border-border pt-6"
      >
        <Field
          id="transfer-reference"
          label={t("transfer.reference")}
          required
          autoComplete="off"
          error={errorText(errors.transferReference?.message)}
          {...register("transferReference")}
        />
        <div>
          <label htmlFor="transfer-proof" className="mb-2 block text-sm font-semibold">
            {t("transfer.proof")}
          </label>
          <input
            id="transfer-proof"
            type="file"
            accept={PROOF_TYPES.join(",")}
            aria-invalid={errors.proof ? true : undefined}
            aria-describedby={`transfer-proof-hint${errors.proof ? " transfer-proof-error" : ""}`}
            className="block w-full text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-border file:bg-cream file:px-4 file:py-2 file:font-semibold"
            {...register("proof")}
          />
          <p id="transfer-proof-hint" className="mt-1.5 text-xs text-muted-foreground">
            {t("transfer.proofHint")}
          </p>
          {errors.proof ? (
            <p id="transfer-proof-error" className="mt-1.5 text-sm text-destructive">
              {errorText(errors.proof.message)}
            </p>
          ) : null}
        </div>
        <p className="text-sm font-semibold">{t("transfer.screenshot")}</p>
        {problem ? <Failure>{t(`transfer.failure.${problem}`)}</Failure> : null}
        <AgreementLine kind="pay" />
        <Button size="lg" type="submit" className="self-start" aria-disabled={isSubmitting}>
          {t(isSubmitting ? "transfer.submitting" : "transfer.submit")}
        </Button>
      </form>

      {order.methods.includes("khqr") ? (
        <>
          {failure ? <Failure>{t(`start.failure.${failure}`)}</Failure> : null}
          <Button
            variant="secondary"
            className="mt-4"
            aria-disabled={busy || isSubmitting}
            onClick={() => {
              if (!sending.current) void start("khqr");
            }}
          >
            {t("transfer.khqr")}
          </Button>
        </>
      ) : null}
    </>
  );
}
