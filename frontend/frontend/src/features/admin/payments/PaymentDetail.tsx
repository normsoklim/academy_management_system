"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/admin/button";
import { downloadDocument } from "@/lib/api/documents";
import { formatCents, type AdminPaymentDetail } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_PANEL,
  AdminPageHeader,
  DetailRow,
} from "../components/AdminPage";
import { getPayment } from "./api";
import { DoneNotice, LoadError, ReadOnlyNote } from "./notes";
import { CourseCode, formatWhen, PaymentStatusBadge, ProofButton } from "./parts";
import { PaymentActions, type DoneKind } from "./PaymentActions";
import { useLoad } from "./useLoad";

const CARD = cn(ADMIN_PANEL, "min-w-0 rounded-[20px] px-4 py-[22px] md:px-6");
/** Two columns that end on the same line: the last card fills what is left. */
const COLUMN = "flex min-w-0 flex-col gap-5 lg:[&>:last-child]:flex-1";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={CARD}>
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function PaymentDetail({ id }: { id: string }) {
  const t = useTranslations("Admin");
  const tPay = useTranslations("Admin.payments");
  const state = useLoad(id, async () => (await getPayment(id)).payment);
  const [done, setDone] = useState<{ id: string; kind: DoneKind } | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const payment = state.data;

  return (
    <section className="flex flex-col gap-5">
      <AdminPageHeader
        title={t("nav.payments")}
        subtitle={id}
        actions={
          <Button asChild variant="outline" className={ADMIN_BTN_OUTLINE}>
            <NextLink
              href={
                payment?.type === "membership"
                  ? "/admin/payments?type=membership"
                  : "/admin/payments"
              }
            >
              {tPay("detail.back")}
            </NextLink>
          </Button>
        }
      />
      <DoneNotice done={done} noticeRef={noticeRef} />
      {state.error === 404 ? (
        <p role="alert" className={cn(ADMIN_PANEL, "p-6 text-sm")}>
          {tPay("errors.payment_not_found")}
        </p>
      ) : state.error !== undefined ? (
        <LoadError onRetry={state.retry} />
      ) : !payment ? (
        <p role="status" className={cn(ADMIN_PANEL, "animate-pulse p-6 text-sm text-admin-muted")}>
          {tPay("loading")}
        </p>
      ) : (
        <>
          <div className={cn(CARD, "flex flex-wrap items-center justify-between gap-x-6 gap-y-4")}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-[30px] leading-tight font-bold tabular-nums">
                  {formatCents(payment.amountCents)}
                </p>
                <PaymentStatusBadge status={payment.status} />
                {payment.refundDue ? (
                  <span className="text-[13px] font-bold text-destructive">
                    {tPay("refundDue")}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[13px] text-admin-muted">
                {payment.payerName} · {tPay(`method.${payment.method}`)} ·{" "}
                {formatWhen(payment.createdAt)}
              </p>
            </div>
            <ReadOnlyNote />
            <div className="flex flex-wrap gap-2 empty:hidden [&>button]:h-9 [&>button]:text-[13px]">
              <PaymentActions
                payment={payment}
                noticeRef={noticeRef}
                onStale={state.refresh}
                onDone={(updated, kind) => {
                  state.set(() => updated);
                  setDone({ id: updated.id, kind });
                }}
              />
            </div>
            {payment.status === "pending_verification" || payment.status === "under_review" ? (
              <p className="basis-full text-[12px] text-admin-muted">{tPay("rule")}</p>
            ) : null}
          </div>
          <Body payment={payment} />
        </>
      )}
    </section>
  );
}

function Body({ payment: p }: { payment: AdminPaymentDetail }) {
  const t = useTranslations("Admin.payments");
  const [documentError, setDocumentError] = useState<"documentNotReady" | "generic" | null>(null);
  /** One seat needs no list of its own: it is the reference above it. */
  const single =
    p.enrollments.length === 1 && p.enrollments[0]!.reference === p.reference
      ? p.enrollments[0]
      : undefined;

  async function download(documentId: string) {
    setDocumentError(null);
    setDocumentError(await downloadDocument(p.id, documentId));
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className={COLUMN}>
        <Panel title={t("detail.payer")}>
          <dl>
            <DetailRow label={t("csv.payerName")} strong>
              {p.payerName}
            </DetailRow>
            <DetailRow label={t("csv.payerEmail")}>{p.payerEmail}</DetailRow>
            {p.studentId ? (
              <DetailRow label={t("detail.studentId")}>{p.studentId}</DetailRow>
            ) : null}
            <DetailRow label={t("csv.reference")}>
              <span className="font-mono">{p.reference}</span>
            </DetailRow>
            <DetailRow label={t("csv.type")}>{t(`type.${p.type}`)}</DetailRow>
            <DetailRow label={t("panel.for")}>
              {p.title} <CourseCode code={p.courseCode} />
            </DetailRow>
            {single ? (
              <DetailRow label={t("detail.enrollment")}>
                {t(`enrollmentStatus.${single.status}`)}
              </DetailRow>
            ) : null}
          </dl>
        </Panel>
        {p.enrollments.length > 0 && !single ? (
          <Panel title={t("detail.enrollments")}>
            <ul className="text-[13px]">
              {p.enrollments.map((e) => (
                <li
                  key={e.reference}
                  className="flex flex-wrap justify-between gap-2 border-t border-admin-line py-2.5"
                >
                  <span>
                    <span className="font-mono font-bold">{e.reference}</span> {e.name}
                  </span>
                  <span className="text-admin-muted">{t(`enrollmentStatus.${e.status}`)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
        {p.documents.length > 0 ? (
          <Panel title={t("detail.documents")}>
            <ul className="text-[13px]">
              {p.documents.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-admin-line py-2.5"
                >
                  <span>
                    {t(`documentKind.${d.kind}`)} <span className="font-mono">{d.number}</span>
                    <span className="block text-admin-muted">
                      {formatWhen(d.issuedAt)} · {formatCents(d.amountCents)}
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn("h-9 text-[13px]", ADMIN_BTN_OUTLINE)}
                    aria-label={t("detail.downloadNamed", { number: d.number })}
                    onClick={() => void download(d.id)}
                  >
                    {t("detail.download")}
                  </Button>
                </li>
              ))}
            </ul>
            <p
              role="alert"
              className="mt-2 text-[13px] font-semibold text-destructive empty:hidden"
            >
              {documentError ? t(`errors.${documentError}`) : null}
            </p>
          </Panel>
        ) : null}
      </div>
      <div className={COLUMN}>
        <Panel title={t("detail.money")}>
          <dl>
            <DetailRow label={t("columns.method")}>{t(`method.${p.method}`)}</DetailRow>
            <DetailRow label={t("csv.paid")}>{p.paidAt ? formatWhen(p.paidAt) : "—"}</DetailRow>
            {/* Finance is told to check this before deciding, so "nothing reported" must show. */}
            {p.received || p.status === "under_review" ? (
              <DetailRow label={t("detail.received")}>
                {p.received ? `${p.received.amount} ${p.received.currency}` : "—"}
              </DetailRow>
            ) : null}
            {p.paidAt ? (
              <>
                <DetailRow label={t("csv.refunded")}>{formatCents(p.refundedCents)}</DetailRow>
                <DetailRow label={t("detail.refundable")}>
                  {formatCents(p.refundableCents)}
                </DetailRow>
                <DetailRow label={t("detail.policy")}>{formatCents(p.policyRefundCents)}</DetailRow>
              </>
            ) : null}
            {p.providerReference ? (
              <DetailRow label={t("detail.providerReference")}>{p.providerReference}</DetailRow>
            ) : null}
            {p.transferReference ? (
              <DetailRow label={t("detail.transferReference")}>{p.transferReference}</DetailRow>
            ) : null}
            {p.proofUrl || p.method === "bank_transfer" ? (
              <DetailRow label={t("detail.proof")}>
                {p.proofUrl ? <ProofButton paymentId={p.id} /> : t("noProof")}
              </DetailRow>
            ) : null}
          </dl>
        </Panel>
        <Panel title={t("detail.quote")}>
          <ul className="text-[13px]">
            {p.quote.lines.map((line, index) => (
              <li
                key={index}
                className="flex justify-between gap-3 border-t border-admin-line py-2.5"
              >
                <span className="min-w-0">
                  {line.title} <CourseCode code={line.courseCode} />
                  <span className="block text-admin-muted">
                    {line.quantity} × {formatCents(line.unitPriceCents)}
                  </span>
                </span>
                <span className="tabular-nums">{formatCents(line.totalCents)}</span>
              </li>
            ))}
          </ul>
          <dl>
            {p.quote.discounts.length > 0 ? (
              <>
                <DetailRow label={t("detail.subtotal")}>
                  {formatCents(p.quote.subtotalCents)}
                </DetailRow>
                {p.quote.discounts.map((d, index) => (
                  <DetailRow
                    key={index}
                    label={d.percentOff === null ? d.name : `${d.name} (${d.percentOff}%)`}
                  >
                    {d.applied
                      ? `-${formatCents(d.amountCents)}`
                      : t("detail.notApplied", { reason: t(`discountReason.${d.reason!}`) })}
                  </DetailRow>
                ))}
                <DetailRow label={t("detail.discount")}>
                  {formatCents(p.quote.discountCents)}
                </DetailRow>
              </>
            ) : null}
            <DetailRow label={t("detail.total")} strong>
              {formatCents(p.quote.totalCents)}
            </DetailRow>
          </dl>
        </Panel>
        {p.refunds.length > 0 ? (
          <Panel title={t("detail.refunds")}>
            <ul className="text-[13px]">
              {p.refunds.map((r) => (
                <li key={r.id} className="border-t border-admin-line py-2.5">
                  <span className="font-semibold">{formatCents(r.amountCents)}</span> · {r.reason}
                  <span className="block text-admin-muted">
                    {formatWhen(r.createdAt)} · {r.createdBy.name} ·{" "}
                    {r.method === "manual"
                      ? `${t("actions.methodManual")} ${r.manualReference ?? ""}`
                      : t("actions.methodProvider")}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}
      </div>
      <div className="min-w-0 lg:col-span-2">
        <Panel title={t("detail.timeline")}>
          <ol className="text-[13px]">
            {p.events.map((event) => (
              <li key={event.id} className="border-t border-admin-line py-2.5">
                <span className="font-semibold">{t(`event.${event.type}`)}</span>
                <span className="block text-admin-muted">
                  {formatWhen(event.at)} · {event.actor?.name ?? t("detail.system")}
                </span>
                {event.note ? <span className="block break-words">{event.note}</span> : null}
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
