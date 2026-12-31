"use client";

import { RefreshCwIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { Link } from "@/i18n/navigation";
import { formatCents, type PaymentMethod } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";

import { checkoutStep, getCheckout, type CheckoutOrder, type CheckoutPayment } from "../api";
import { CARD, Deadline, Failure, Heading, type HeadingRef } from "./parts";
import { QuoteBreakdown } from "./QuoteBreakdown";
import { Transfer } from "./Transfer";
import { usePolling } from "./usePolling";
import { statusOf, useStartPayment } from "./useStartPayment";

// P2.3-05: one checkout for students and guests, opened from a pay link. It shows what the API
// says and never works out a price or decides that something is paid.
export function Checkout() {
  const { payToken } = useParams<{ payToken: string }>();
  const [attempt, setAttempt] = useState(0);
  // A new key starts clean for another link or a retry.
  return (
    <CheckoutLoader
      key={`${payToken}-${attempt}`}
      payToken={decodeURIComponent(payToken)}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

function CheckoutLoader({ payToken, onRetry }: { payToken: string; onRetry: () => void }) {
  const t = useTranslations("Checkout");
  const [state, setState] = useState<CheckoutOrder | "loading" | "missing" | "error">("loading");

  useEffect(() => {
    let active = true;
    getCheckout(payToken).then(
      ({ order }) => active && setState(order),
      (e) => active && setState(statusOf(e) === 404 ? "missing" : "error"),
    );
    return () => {
      active = false;
    };
  }, [payToken]);

  if (state === "loading") return <CheckoutSkeleton />;
  if (state === "missing" || state === "error") {
    return (
      <div role="alert" className={`${CARD} max-w-[640px]`}>
        <h2 className="text-xl font-bold">{t(`${state}.title`)}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(`${state}.text`)}</p>
        {state === "error" ? (
          <Button variant="secondary" size="lg" className="mt-5" onClick={onRetry}>
            <RefreshCwIcon aria-hidden="true" />
            {t("retry")}
          </Button>
        ) : (
          <Button asChild size="lg" className="mt-5">
            <Link href="/contact#inquiry">{t("contact")}</Link>
          </Button>
        )}
      </div>
    );
  }
  return <OrderView payToken={payToken} order={state} onOrder={setState} />;
}

export function CheckoutSkeleton() {
  const t = useTranslations("Checkout");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="grid animate-pulse gap-6 motion-reduce:animate-none lg:grid-cols-[1fr_380px]"
    >
      <div className={`${CARD} h-96`} />
      <div className={`${CARD} h-64`} />
    </div>
  );
}

function OrderView({
  payToken,
  order,
  onOrder,
}: {
  payToken: string;
  order: CheckoutOrder;
  onOrder: (order: CheckoutOrder) => void;
}) {
  const step = checkoutStep(order);
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);

  // When the screen changes, move focus to its heading so it is read out.
  useEffect(() => {
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
      <section className={CARD}>
        {step === "start" ? (
          <Start payToken={payToken} order={order} onOrder={onOrder} headingRef={heading} />
        ) : step === "scan" ? (
          <Scan
            payToken={payToken}
            payment={order.payment!}
            khqr={order.payment!.khqr!}
            canTransfer={order.methods.includes("bank_transfer")}
            onOrder={onOrder}
            headingRef={heading}
          />
        ) : step === "transfer" ? (
          <Transfer payToken={payToken} order={order} onOrder={onOrder} headingRef={heading} />
        ) : (
          <>
            <Result step={step} order={order} headingRef={heading} />
            {step === "checking" ? <Waiting payToken={payToken} onOrder={onOrder} /> : null}
          </>
        )}
      </section>
      <Summary order={order} />
    </div>
  );
}

function Start({
  payToken,
  order,
  onOrder,
  headingRef,
}: {
  payToken: string;
  order: CheckoutOrder;
  onOrder: (order: CheckoutOrder) => void;
  headingRef: HeadingRef;
}) {
  const t = useTranslations("Checkout.start");
  const { busy, failure, start } = useStartPayment(payToken, onOrder);
  const [picked, setPicked] = useState<PaymentMethod>("khqr");
  const choice = order.methods.length > 1;
  const method = order.methods.includes(picked) ? picked : order.methods[0]!;
  const again = order.payment?.status === "expired" && order.payment.method === "khqr";
  const heading = again
    ? "again"
    : choice
      ? "choose"
      : method === "bank_transfer"
        ? "bankOnly"
        : null;

  return (
    <>
      <Heading headingRef={headingRef}>{t(heading ? `${heading}Title` : "title")}</Heading>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {t(heading ? `${heading}Text` : "text")}
      </p>
      {order.payBy ? <Deadline at={order.payBy} message={(time) => t("payBy", { time })} /> : null}
      {choice ? (
        <fieldset className="mt-5 flex flex-col gap-3">
          <legend className="sr-only">{t("method")}</legend>
          {order.methods.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-4 has-checked:border-foreground has-checked:bg-cream"
            >
              <input
                type="radio"
                name="method"
                value={option}
                checked={method === option}
                onChange={() => setPicked(option)}
                className="mt-1 size-4 shrink-0 accent-foreground"
              />
              <span>
                <span className="block text-sm font-bold">{t(`${option}.label`)}</span>
                <span className="block text-sm text-muted-foreground">{t(`${option}.text`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
      {failure ? <Failure>{t(`failure.${failure}`)}</Failure> : null}
      <AgreementLine kind="pay" className="mt-6 -mb-3" />
      <Button size="lg" className="mt-6" aria-disabled={busy} onClick={() => void start(method)}>
        {method === "bank_transfer"
          ? t(busy ? "bank_transfer.starting" : "bank_transfer.pay")
          : t(busy ? "starting" : again ? "again" : "pay")}
      </Button>
    </>
  );
}

function Scan({
  payToken,
  payment,
  khqr,
  canTransfer,
  onOrder,
  headingRef,
}: {
  payToken: string;
  payment: CheckoutPayment;
  khqr: NonNullable<CheckoutPayment["khqr"]>;
  canTransfer: boolean;
  onOrder: (order: CheckoutOrder) => void;
  headingRef: HeadingRef;
}) {
  const t = useTranslations("Checkout.scan");
  const tStart = useTranslations("Checkout.start");
  const offline = usePolling(payToken, onOrder);
  const { busy, failure, start } = useStartPayment(payToken, onOrder);
  const amount = formatCents(payment.amountCents);

  return (
    <div className="text-center">
      <Heading headingRef={headingRef}>{t("title")}</Heading>
      <p className="mx-auto mt-2 max-w-[440px] text-sm leading-relaxed text-muted-foreground">
        {t("text")}
      </p>
      <div className="mx-auto mt-6 w-full max-w-[300px] rounded-[24px] border border-border bg-white p-5">
        <p className="text-sm font-semibold">{khqr.merchantName}</p>
        <p className="mt-1 text-3xl font-bold">{amount}</p>
        {/* A data URL from the API: next/image has nothing to optimize. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={khqr.qrImage}
          alt={t("qrAlt", { amount })}
          width={260}
          height={260}
          className="mt-4 aspect-square w-full"
        />
      </div>
      {khqr.deeplink ? (
        <Button asChild size="lg" className="mt-5">
          <a href={khqr.deeplink}>{t("openApp")}</a>
        </Button>
      ) : null}
      <p className="mt-5 text-sm font-semibold">
        <Countdown key={khqr.expiresAt} until={khqr.expiresAt} />
      </p>
      <p
        role="status"
        className="mx-auto mt-3 max-w-[440px] text-sm leading-relaxed text-muted-foreground"
      >
        {t(offline ? "offline" : "waiting")}
      </p>
      <p className="mt-4 text-xs text-muted-foreground">
        {t("paymentId")} <span className="font-mono font-bold">{payment.id}</span>
      </p>
      {canTransfer ? (
        <>
          {failure ? <Failure>{tStart(`failure.${failure}`)}</Failure> : null}
          <Button
            variant="secondary"
            className="mt-4"
            aria-disabled={busy}
            aria-describedby="switch-hint"
            onClick={() => void start("bank_transfer")}
          >
            {t("switch")}
          </Button>
          <p id="switch-hint" className="mt-2 text-xs text-muted-foreground">
            {t("switchHint")}
          </p>
        </>
      ) : null}
    </div>
  );
}

/** For display only: the API decides when a code has expired. */
export function Countdown({ until }: { until: string }) {
  const t = useTranslations("Checkout.scan");
  const secondsLeft = () => Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / 1000));
  const [left, setLeft] = useState(secondsLeft);
  useEffect(() => {
    const timer = setInterval(
      () => setLeft(Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / 1000))),
      1000,
    );
    return () => clearInterval(timer);
  }, [until]);
  if (left === 0) return t("expiring");
  return t("expiresIn", {
    time: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`,
  });
}

/** Finance decides; the page changes by itself when it has. */
function Waiting({
  payToken,
  onOrder,
}: {
  payToken: string;
  onOrder: (order: CheckoutOrder) => void;
}) {
  const t = useTranslations("Checkout.scan");
  const offline = usePolling(payToken, onOrder);
  return (
    <p role="status" className="mt-4 text-sm text-muted-foreground empty:hidden">
      {offline ? t("offline") : null}
    </p>
  );
}

function Result({
  step,
  order,
  headingRef,
}: {
  step: "paid" | "checking" | "closed";
  order: CheckoutOrder;
  headingRef: HeadingRef;
}) {
  const t = useTranslations("Checkout");
  const { user } = useSession();
  const { type, courseCode, paymentStatus, payment } = order;
  const refunded = paymentStatus === "refunded" || paymentStatus === "partially_refunded";
  const key = refunded
    ? "refunded"
    : paymentStatus === "failed"
      ? "rejected"
      : paymentStatus === "pending_verification" && payment?.method === "bank_transfer"
        ? "transferSent"
        : step;

  const online =
    type === "online_course"
      ? { closed: `/learn/courses/${courseCode}`, label: t("next.videoCourse") }
      : type === "learning_pass"
        ? { closed: "/learn/pass", label: t("next.pass") }
        : null;
  const next = online
    ? step === "paid"
      ? { href: "/learn", label: t("next.learning") }
      : { href: online.closed, label: online.label }
    : step === "paid" && user?.role === "student" && type !== "group"
      ? type === "membership"
        ? { href: "/account/membership", label: t("next.membership") }
        : { href: "/account/enrollments", label: t("next.enrollments") }
      : step === "closed" && type === "membership"
        ? { href: "/membership", label: t("next.join") }
        : step === "closed" && courseCode && type === "enrollment"
          ? { href: `/enroll?course=${encodeURIComponent(courseCode)}`, label: t("next.enroll") }
          : { href: "/courses", label: t("next.courses") };

  return (
    <>
      <Heading headingRef={headingRef}>{t(`result.${key}.title`)}</Heading>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {key === "paid" ? t(`result.paid.${type}`) : t(`result.${key}.text`)}
      </p>
      {payment && (key === "transferSent" || key === "rejected") ? (
        <p className="mt-3 text-sm">
          {t("scan.paymentId")} <span className="font-mono font-bold">{payment.id}</span>
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href={next.href}>{next.label}</Link>
        </Button>
        {step === "paid" ? null : (
          <Button asChild size="lg" variant="secondary">
            <Link href="/contact#inquiry">{t("contact")}</Link>
          </Button>
        )}
      </div>
    </>
  );
}

function Summary({ order }: { order: CheckoutOrder }) {
  const t = useTranslations("Checkout.summary");
  const tQuote = useTranslations("Quote");
  const format = useFormatter();
  const { quote } = order;
  const row = "flex justify-between gap-4";
  return (
    <aside aria-labelledby="checkout-summary" className={CARD}>
      <h2 id="checkout-summary" className="text-lg font-bold">
        {t("title")}
      </h2>
      <ul className="mt-4 flex flex-col gap-3 border-t border-border pt-4 text-sm">
        {quote.lines.map((line) => (
          <li key={line.courseCode ?? line.title} className={row}>
            <span className="min-w-0">
              <span className="block font-semibold">{line.title}</span>
              {line.courseCode ? (
                <span className="font-mono text-xs font-bold text-muted-foreground">
                  {line.courseCode}
                </span>
              ) : null}
              {line.quantity > 1 ? (
                <span className="block text-xs text-muted-foreground">
                  {t("seats", { count: line.quantity })}
                </span>
              ) : null}
            </span>
            <span className="font-semibold">
              {line.totalCents === 0 && line.discountCents > 0
                ? tQuote("free")
                : formatCents(line.totalCents + line.discountCents)}
            </span>
          </li>
        ))}
      </ul>
      {order.startsAt ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("starts", {
            date: format.dateTime(new Date(order.startsAt), {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Phnom_Penh",
            }),
          })}
        </p>
      ) : null}
      <div className="mt-4 border-t border-border pt-4">
        <QuoteBreakdown quote={quote} />
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {t("reference")} <span className="font-mono font-bold break-all">{order.reference}</span>
      </p>
    </aside>
  );
}
