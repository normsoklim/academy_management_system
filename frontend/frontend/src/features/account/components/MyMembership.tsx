"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { checkoutHref } from "@/features/checkout/api";
import {
  cancelMyMembership,
  getMyMembership,
  renewMembership,
  type Membership,
} from "@/features/membership/api";
import { Link } from "@/i18n/navigation";
import { formatCents } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { errorStatus } from "../../auth/components/FormParts";
import { getMyPayments, type MyPayment } from "../payments";
import { AccountError, AccountSkeleton, SignedOutCard } from "./AccountParts";
import { PaymentStatusChip } from "./MyPayments";

const CARD =
  "rounded-[24px] border border-border bg-card p-6 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-8";
const GOOD = "bg-status-open-soft text-status-open";
const WAIT = "bg-status-few-soft text-status-few";
const ENDED = "bg-status-closed-soft text-status-closed";

const MEMBER_STYLE: Record<Membership["status"], string> = {
  pending_payment: WAIT,
  active: GOOD,
  grace: WAIT,
  cancelled: ENDED,
  expired: ENDED,
};
type State = "loading" | "error" | { membership: Membership | null; payments: MyPayment[] };
type Notice = { key: "renewed" | "cancelled" | "actionError" | "changed"; error?: boolean };

function useDate() {
  const format = useFormatter();
  return (iso: string | null) =>
    iso ? format.dateTime(new Date(iso), { dateStyle: "long", timeZone: "Asia/Phnom_Penh" }) : "—";
}

// P2.2-07: status, renewal, cancel and membership payments. The API says what may be done
// (`canRenew`, `canCancel`); this page only shows it.
export function MyMembership() {
  const t = useTranslations("Account.membership");
  const session = useSession();
  const [state, setState] = useState<State>("loading");
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<Notice | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (session.status !== "signed-in") return;
    let active = true;
    Promise.all([
      getMyMembership(), // One page of 100 is more than eight years of monthly payments.
      getMyPayments({ type: "membership", pageSize: 100 }),
    ]).then(
      ([{ membership }, { payments }]) => active && setState({ membership, payments }),
      (e) => {
        if (active && errorStatus(e) !== 401) setState("error");
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, session.status]);

  if (session.status !== "loading" && session.status !== "signed-in") return <SignedOutCard />;
  if (session.status === "loading" || state === "loading") return <AccountSkeleton />;
  if (state === "error") {
    return (
      <AccountError
        title={t("loadErrorTitle")}
        text={t("loadErrorText")}
        onRetry={() => {
          setState("loading");
          setAttempt((n) => n + 1);
        }}
      />
    );
  }

  const { membership, payments } = state;

  /** Draws the message first, so it exists before focus moves to it. */
  function show(next: Notice, updated?: Membership) {
    flushSync(() => {
      setNotice(next);
      if (updated) setState({ membership: updated, payments });
    });
    noticeRef.current?.focus();
  }

  function failed(e: unknown) {
    if (errorStatus(e) === 401) return;
    // 409: it changed in another tab or by staff. Load what is true now.
    const stale = errorStatus(e) === 409;
    show({ key: stale ? "changed" : "actionError", error: true });
    if (stale) setAttempt((n) => n + 1);
  }

  return (
    <div>
      <h2 className="text-2xl font-bold sm:text-3xl">{t("title")}</h2>
      <p className="mt-2 max-w-[640px] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
        {t("lead")}
      </p>
      {notice ? (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role={notice.error ? "alert" : "status"}
          className={cn(
            "mt-5 max-w-[720px] rounded-2xl px-5 py-4 text-sm font-semibold outline-none",
            notice.error ? "bg-destructive/10 text-destructive" : GOOD,
          )}
        >
          {t(`notice.${notice.key}`)}
        </p>
      ) : null}

      {membership ? (
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-2">
          <StatusCard
            membership={membership}
            checking={payments.some(
              (p) => p.status === "pending_verification" || p.status === "under_review",
            )}
            noticeRef={noticeRef}
            onRenewed={(updated) => show({ key: "renewed" }, updated)}
            onCancelled={(updated) => show({ key: "cancelled" }, updated)}
            onFailed={failed}
          />
          <Payments payments={payments} />
        </div>
      ) : (
        <div className={cn(CARD, "mt-7 max-w-[640px]")}>
          <h3 className="text-xl font-bold">{t("emptyTitle")}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("emptyText")}</p>
          <Button asChild size="lg" className="mt-5">
            <Link href="/membership">{t("seeMembership")}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}

function StatusCard({
  membership: m,
  checking,
  noticeRef,
  onRenewed,
  onCancelled,
  onFailed,
}: {
  membership: Membership;
  /** A payment has been sent and staff are checking it. */
  checking: boolean;
  noticeRef: RefObject<HTMLElement | null>;
  onRenewed: (membership: Membership) => void;
  onCancelled: (membership: Membership) => void;
  onFailed: (error: unknown) => void;
}) {
  const t = useTranslations("Account.membership");
  const date = useDate();
  const [renewing, setRenewing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  async function renew() {
    if (renewing) return;
    setRenewing(true);
    try {
      onRenewed((await renewMembership()).membership);
    } catch (e) {
      onFailed(e);
    } finally {
      setRenewing(false);
    }
  }

  const facts: [string, string][] = [];
  if (m.startedAt) facts.push([t("memberSince"), date(m.startedAt)]);
  if (m.currentPeriodEnd)
    facts.push([t(m.benefitActive ? "paidUntil" : "endedOn"), date(m.currentPeriodEnd)]);
  if (m.status === "grace") facts.push([t("renewBy"), date(m.graceUntil)]);
  facts.push([t("price"), t("perMonth", { price: formatCents(m.priceCents) })]);
  if (m.renewalPriceCents !== null)
    facts.push([t("renewalPrice"), t("perMonth", { price: formatCents(m.renewalPriceCents) })]);

  return (
    <section aria-labelledby="membership-status" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="membership-status" className="text-xl font-bold">
          {t("statusTitle")}
        </h3>
        <span className={cn("rounded-full px-3 py-1 text-xs font-bold", MEMBER_STYLE[m.status])}>
          {t(`status.${m.status}`)}
        </span>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {t(`text.${m.status}`, {
          date: date(m.status === "grace" ? m.graceUntil : m.currentPeriodEnd),
        })}
      </p>
      <dl className="mt-5 border-t border-border text-sm">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-border py-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {m.payToken ? (
        <p className="mt-5 rounded-2xl bg-cream px-4 py-3 text-sm leading-relaxed">
          {t(checking ? "checking" : "waiting")}
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3 empty:hidden">
        {features.payments && m.payToken && !checking ? (
          <Button asChild size="lg" className="bg-ink shadow-none hover:bg-foreground/90">
            <Link href={checkoutHref(m.payToken)}>{t("pay")}</Link>
          </Button>
        ) : null}
        {m.canRenew && !m.payToken ? (
          <Button
            size="lg"
            className="bg-ink shadow-none hover:bg-foreground/90"
            aria-disabled={renewing}
            onClick={() => void renew()}
          >
            {t(renewing ? "renewing" : "renew")}
          </Button>
        ) : null}
        {m.status === "expired" ? (
          <Button asChild size="lg">
            <Link href="/membership">{t("joinAgain")}</Link>
          </Button>
        ) : null}
        {m.canCancel ? (
          <Button ref={cancelRef} size="lg" variant="cancel" onClick={() => setConfirming(true)}>
            {t("cancel")}
          </Button>
        ) : null}
      </div>
      <CancelDialog
        open={confirming}
        text={
          m.status === "grace"
            ? t("dialog.textGrace")
            : t("dialog.text", { date: date(m.currentPeriodEnd) })
        }
        onClose={() => setConfirming(false)}
        triggerRef={cancelRef}
        noticeRef={noticeRef}
        onDone={(updated) => {
          setConfirming(false);
          onCancelled(updated);
        }}
        onFailed={(e) => {
          setConfirming(false);
          onFailed(e);
        }}
      />
    </section>
  );
}

function CancelDialog({
  open,
  text,
  triggerRef,
  noticeRef,
  onClose,
  onDone,
  onFailed,
}: {
  open: boolean;
  text: string;
  triggerRef: RefObject<HTMLElement | null>;
  noticeRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  onDone: (membership: Membership) => void;
  onFailed: (error: unknown) => void;
}) {
  const t = useTranslations("Account.membership.dialog");
  const [busy, setBusy] = useState(false);
  const answered = useRef(false);

  async function confirm() {
    setBusy(true);
    answered.current = true; // success or failure, a message is shown
    try {
      onDone((await cancelMyMembership()).membership);
    } catch (e) {
      onFailed(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing mid-save would look like the change was called off.
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent
        closeLabel={t("close")}
        onCloseAutoFocus={(event) => {
          // Opened without a DialogTrigger, so focus is put back by hand.
          event.preventDefault();
          (answered.current ? noticeRef : triggerRef).current?.focus();
          answered.current = false;
        }}
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{text}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-2">
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
            {t("keep")}
          </Button>
          <Button type="button" variant="cancel" disabled={busy} onClick={() => void confirm()}>
            {t(busy ? "saving" : "confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Payments({ payments }: { payments: MyPayment[] }) {
  const t = useTranslations("Account.membership.payments");
  const tp = useTranslations("Account.payments");
  const date = useDate();
  return (
    <section aria-labelledby="membership-payments" className={CARD}>
      <h3 id="membership-payments" className="text-xl font-bold">
        {t("title")}
      </h3>
      {payments.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="mt-4 border-t border-border">
          {payments.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-4 border-b border-border py-3.5"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold">{date(p.createdAt)}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{tp(`method.${p.method}`)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{formatCents(p.amountCents)}</p>
                <PaymentStatusChip status={p.status} />
              </div>
            </li>
          ))}
        </ul>
      )}
      {features.payments ? (
        <Link
          href="/account/payments"
          className="mt-4 inline-block rounded text-sm font-bold text-brand-deep outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring"
        >
          {t("all")}
        </Link>
      ) : null}
    </section>
  );
}
