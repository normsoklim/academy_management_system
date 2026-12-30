"use client";

import { DownloadIcon, ReceiptTextIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { checkoutHref } from "@/features/checkout/api";
import { Link } from "@/i18n/navigation";
import { downloadDocument } from "@/lib/api/documents";
import { formatCents, type PaymentStatus } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import { errorStatus } from "../../auth/components/FormParts";
import { getMyPayments, type MyPayment, type MyPaymentsPage } from "../payments";
import { AccountError, AccountSkeleton, SignedOutCard } from "./AccountParts";

const WAIT = "bg-status-few-soft text-status-few";
const ENDED = "bg-status-closed-soft text-status-closed";
const STATUS_STYLE: Record<PaymentStatus, string> = {
  pending: WAIT,
  pending_verification: WAIT,
  under_review: WAIT,
  paid: "bg-status-open-soft text-status-open",
  failed: ENDED,
  expired: ENDED,
  refunded: ENDED,
  partially_refunded: ENDED,
};

export function PaymentStatusChip({ status }: { status: PaymentStatus }) {
  const t = useTranslations("Account.payments.status");
  return (
    <span
      className={cn(
        "mt-1 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold",
        STATUS_STYLE[status],
      )}
    >
      {t(status)}
    </span>
  );
}

// `query` is the page the answer belongs to, so a page change shows the skeleton at once.
type Loaded = { query: string; data: MyPaymentsPage | "error" };

// P2.3-10: every payment the student made, with its invoice, receipt and credit note.
export function MyPayments() {
  const t = useTranslations("Account.payments");
  const tc = useTranslations("Catalog");
  const session = useSession();
  const query = useSearchParams().get("page") ?? "1";
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (session.status !== "signed-in") return;
    let active = true;
    getMyPayments({ page: Number(query) || 1 }).then(
      (data) => active && setLoaded({ query, data }),
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ query, data: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, query, session.status]);

  if (session.status !== "loading" && session.status !== "signed-in") return <SignedOutCard />;
  if (session.status === "loading" || loaded?.query !== query)
    return <AccountSkeleton variant="list" />;
  if (loaded.data === "error") {
    return (
      <AccountError
        title={t("loadErrorTitle")}
        text={t("loadErrorText")}
        onRetry={() => {
          setLoaded(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  const { payments, total, page, pageSize } = loaded.data;
  return (
    <div>
      <h2 className="text-2xl font-bold sm:text-3xl">{t("title")}</h2>
      <p className="mt-2 max-w-[640px] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
        {t("lead")}
      </p>
      {payments.length === 0 ? (
        <div className="mt-7 max-w-[640px] rounded-[24px] border border-dashed border-[#DDD8D0] bg-card p-8 text-center">
          <span
            aria-hidden="true"
            className="mx-auto grid size-14 place-items-center rounded-2xl bg-cream text-brand-deep"
          >
            <ReceiptTextIcon className="size-6" />
          </span>
          <h3 className="mt-4 text-xl font-bold">{t("emptyTitle")}</h3>
          <p className="mx-auto mt-2 max-w-[440px] text-sm leading-relaxed text-muted-foreground">
            {t("emptyText")}
          </p>
          <Button asChild size="lg" className="mt-5">
            <Link href="/courses">{t("browse")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <ul className="mt-7 flex flex-col gap-4">
            {payments.map((p) => (
              <li key={p.id}>
                <PaymentCard payment={p} />
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            totalPages={Math.ceil(total / pageSize)}
            hrefFor={(n) => (n > 1 ? `/account/payments?page=${n}` : "/account/payments")}
            navLabel={tc("pagination")}
            previousLabel={tc("previous")}
            nextLabel={tc("next")}
            pageLabel={(n) => tc("page", { page: n })}
            renderLink={(props) => <Link {...props} />}
          />
        </>
      )}
    </div>
  );
}

function PaymentCard({ payment: p }: { payment: MyPayment }) {
  const t = useTranslations("Account.payments");
  const format = useFormatter();
  const [failure, setFailure] = useState<"documentNotReady" | "generic" | null>(null);
  const date = format.dateTime(new Date(p.paidAt ?? p.createdAt), {
    dateStyle: "long",
    timeZone: "Asia/Phnom_Penh",
  });

  async function download(documentId: string) {
    setFailure(null);
    setFailure(await downloadDocument(p.id, documentId));
  }

  return (
    <article className="rounded-[24px] border border-border bg-card p-5 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">{t(`type.${p.type}`)}</p>
          <h3 className="mt-1 text-lg leading-snug font-bold">{p.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {date} · {t(`method.${p.method}`)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xl font-bold">{formatCents(p.amountCents)}</p>
          <PaymentStatusChip status={p.status} />
          {p.refundedCents > 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {t("refunded", { amount: formatCents(p.refundedCents) })}
            </p>
          ) : null}
        </div>
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-border pt-4 text-sm">
        {[
          [t("payment"), p.id],
          [t("reference"), p.reference],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-mono font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {p.payToken || p.documents.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2.5">
          {p.payToken ? (
            <Button asChild>
              <Link href={checkoutHref(p.payToken)}>
                {t("pay")}
                <span className="sr-only">: {p.id}</span>
              </Link>
            </Button>
          ) : null}
          {p.documents.map((d) => (
            <Button key={d.id} variant="secondary" onClick={() => void download(d.id)}>
              <DownloadIcon aria-hidden="true" />
              <span className="sr-only">{t("download")} </span>
              {t(`document.${d.kind}`)}
              <span className="sr-only"> {d.number}</span>
            </Button>
          ))}
        </div>
      ) : null}
      <p role="alert" className="mt-3 text-sm font-semibold text-destructive empty:hidden">
        {failure ? t(`failure.${failure}`) : null}
      </p>
    </article>
  );
}
