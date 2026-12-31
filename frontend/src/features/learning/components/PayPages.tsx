"use client";

import { CircleCheckIcon, ClockIcon, InfoIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { checkoutStep, getCheckout, type CheckoutOrder } from "@/features/checkout/api";
import { Countdown } from "@/features/checkout/components/Checkout";
import { Deadline, Failure, Heading, type HeadingRef } from "@/features/checkout/components/parts";
import { Transfer } from "@/features/checkout/components/Transfer";
import { usePolling } from "@/features/checkout/components/usePolling";
import { useStartPayment } from "@/features/checkout/components/useStartPayment";
import { errorStatus } from "@/features/auth/components/FormParts";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { Link, useRouter } from "@/i18n/navigation";
import type { PaymentMethod } from "@/lib/api/phase2";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import {
  getLibrary,
  getOnlineCourse,
  orderCourse,
  orderPass,
  type Library,
  type OnlineCourse,
} from "../api";
import { listOf, price, useShortDate } from "../format";
import { passFacts } from "../pass";
import { stepHref } from "../steps";
import { LearnPage } from "./LearnPage";
import { PromoCodeField } from "./PromoCodeField";
import { RED } from "./PlayerBar";
import { CATEGORY_BG } from "./StepTrack";

// LMS design screens 5 and 5b (P3.2-07): paying for a video course and for the learning pass. The
// order, its price and its state come from the pay link that every other payment uses too.
type Paying = { payToken: string; order: CheckoutOrder };
/** `pay` is null when there is nothing to buy: it is already open, or it is not for sale. */
type Loaded<T> = { item: T; pay: Paying | null };

async function withOrder<T>(
  read: () => Promise<T>,
  sells: (item: T) => boolean,
  order: () => Promise<{ payToken: string | null }>,
): Promise<Loaded<T>> {
  const item = await read();
  if (!sells(item)) return { item, pay: null };
  try {
    const { payToken } = await order();
    // It cost nothing, so it is open already.
    if (!payToken) return { item: await read(), pay: null };
    return { item, pay: { payToken, ...(await getCheckout(payToken)) } };
  } catch (e) {
    // Paid or closed since the page was read: show what is true now.
    if (errorStatus(e) === 409) return { item: await read(), pay: null };
    throw e;
  }
}

const ownAccess = (course: OnlineCourse) => course.access.find((a) => a.source !== "pass");

export function CoursePayPage() {
  const t = useTranslations("Learn.pay");
  const tCourse = useTranslations("Learn.course");
  const { code: param } = useParams<{ code: string }>();
  const code = decodeURIComponent(param);
  const router = useRouter();
  const load = useCallback(
    () =>
      withOrder(
        async () => {
          try {
            return await getOnlineCourse(code);
          } catch (e) {
            if (errorStatus(e) !== 404) throw e;
            // Unpublished since: an order made before can still be paid, on the general page.
            const { payToken } = await orderCourse(code);
            router.replace(`/checkout/${payToken}`);
            return new Promise<never>(() => {});
          }
        },
        (c) => !ownAccess(c) && c.locked !== "revoked",
        () => orderCourse(code),
      ),
    [code, router],
  );
  return (
    <LearnPage
      title={t("course.title")}
      load={load}
      skeleton={<PaySkeleton />}
      missing={{ title: tCourse("missingTitle"), text: tCourse("missingText") }}
    >
      {({ item, pay }) => (
        <PayView
          key={pay?.payToken}
          kind="course"
          first={pay}
          summary={
            <>
              <Tile className={CATEGORY_BG[item.category]}>{item.category}</Tile>
              <h2 className="mt-[18px] text-xl leading-[1.3] font-bold tracking-normal">
                {item.title}
              </h2>
              <p className="mt-1.5 text-[15px] leading-normal text-lms-muted">
                {/* What this order was sold with, also when the course changed since. */}
                {tCourse(`period.${(pay?.order.accessPeriod ?? item.accessPeriod).unit}`, {
                  count: (pay?.order.accessPeriod ?? item.accessPeriod).count,
                })}
              </p>
            </>
          }
          courseCode={item.code}
          done={(justPaid, free) => <CourseDone course={item} justPaid={justPaid} free={free} />}
        />
      )}
    </LearnPage>
  );
}

export function PassPayPage() {
  const t = useTranslations("Learn.pay");
  const locale = useLocale();
  const load = useCallback(
    () =>
      withOrder(
        getLibrary,
        (l) => (l.pass ? l.pass.renewalPriceCents : l.passOffer) !== null,
        orderPass,
      ),
    [],
  );
  return (
    <LearnPage title={t("pass.title")} load={load} skeleton={<PaySkeleton />}>
      {({ item, pay }) => (
        <PayView
          key={pay?.payToken}
          kind="pass"
          first={pay}
          summary={
            <>
              <Tile className="bg-lms-dark">{t("pass.tile")}</Tile>
              <h2 className="mt-[18px] text-xl leading-[1.3] font-bold tracking-normal">
                {t("pass.name")}
              </h2>
              <p className="mt-1.5 text-[15px] leading-normal text-lms-muted">
                {t("pass.terms", { categories: categoriesOf(item, locale) })}
              </p>
            </>
          }
          done={(justPaid) => <PassDone library={item} justPaid={justPaid} />}
        />
      )}
    </LearnPage>
  );
}

const categoriesOf = (library: Library, locale: string) =>
  listOf([...new Set(passFacts(library).inPass.map((c) => c.category))], locale);

function Tile({ className, children }: { className: string; children: string }) {
  return (
    <div
      className={cn(
        "inline-flex h-16 items-center justify-center rounded-2xl px-[18px] text-xl font-bold text-white",
        className,
      )}
    >
      {children}
    </div>
  );
}

const CARD = "rounded-[20px] border border-lms-line bg-white";

function PayView({
  kind,
  first,
  summary,
  done,
  courseCode,
}: {
  kind: "course" | "pass";
  first: Paying | null;
  summary: ReactNode;
  done: (justPaid: boolean, free?: boolean) => ReactNode;
  /** Only a single course takes a discount code. */
  courseCode?: string;
}) {
  const t = useTranslations("Learn.pay");
  // A discount code can replace the order, and then the pay link changes too.
  const [paying, setPaying] = useState(first);
  const order = paying?.order ?? null;
  const payToken = paying?.payToken ?? "";
  const setOrder = useCallback(
    (next: CheckoutOrder) => setPaying((now) => now && { ...now, order: next }),
    [],
  );
  const start = useStartPayment(payToken, setOrder);
  const [applying, setApplying] = useState(false);
  const [notice, setNotice] = useState("");
  const [free, setFree] = useState(false);
  const step = order ? checkoutStep(order) : "paid";
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  // When the screen changes, move the focus to its heading so it is read out.
  useEffect(() => {
    if (shown.current !== step) heading.current?.focus();
    shown.current = step;
  }, [step]);

  if (free) return done(true, true);
  if (!order || step === "paid") return done(Boolean(first));
  if (step === "checking" || step === "closed")
    return (
      <Ended kind={kind} payToken={payToken} order={order} onOrder={setOrder} heading={heading} />
    );
  return (
    <div className="mx-auto max-w-[1056px]">
      <h1 className="text-[44px] leading-[1.08] font-bold tracking-[-1.1px] max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]">
        {t(`${kind}.title`)}
      </h1>
      <div className="mt-8 flex flex-wrap items-start gap-8">
        <section
          aria-label={t("method")}
          className={cn(CARD, "min-w-0 flex-[999_1_540px] p-5 max-[701px]:basis-full sm:p-8")}
        >
          <Methods
            kind={kind}
            payToken={payToken}
            order={order}
            onOrder={setOrder}
            heading={heading}
            payment={start}
            locked={applying}
          />
        </section>
        <aside
          aria-label={t("summary")}
          className={cn(CARD, "flex-[1_1_320px] p-7 max-[701px]:basis-full")}
        >
          {summary}
          <Total kind={kind} order={order} />
          {courseCode && features.promotions && step === "start" ? (
            <PromoCodeField
              courseCode={courseCode}
              paying={{ payToken, order }}
              disabled={start.busy}
              onBusy={setApplying}
              onPaying={setPaying}
              onNotice={setNotice}
              onFree={() => setFree(true)}
            />
          ) : null}
          {/* Outside the field, which goes away once a payment is started. */}
          <p role="status" className="mt-3 text-sm leading-normal text-lms-muted empty:mt-0">
            {notice}
          </p>
        </aside>
      </div>
    </div>
  );
}

function Total({
  kind,
  order: { quote, reference },
}: {
  kind: "course" | "pass";
  order: CheckoutOrder;
}) {
  const t = useTranslations("Learn.pay");
  const tQuote = useTranslations("Quote");
  const row = "flex items-baseline justify-between gap-4";
  return (
    <>
      <dl className="mt-[22px] flex flex-col gap-2 border-t border-lms-line pt-[18px]">
        {quote.discountCents > 0 ? (
          <>
            <div className={cn(row, "text-[15px]")}>
              <dt>{t("normal")}</dt>
              <dd>{price(quote.subtotalCents)}</dd>
            </div>
            <div className={cn(row, "text-[15px] text-lms-green")}>
              <dt>
                {quote.discounts
                  .filter((d) => d.applied)
                  .map((d) =>
                    d.source === "member"
                      ? t("member")
                      : d.source === "code"
                        ? tQuote("code", { code: d.name })
                        : d.name,
                  )
                  .join(", ")}
              </dt>
              <dd>−{price(quote.discountCents)}</dd>
            </div>
          </>
        ) : null}
        <div className={row}>
          <dt className="text-base font-semibold">{t(`${kind}.due`)}</dt>
          <dd className="text-[30px] font-bold tracking-[-0.6px]">{price(quote.totalCents)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-lms-muted">
        {t("reference")} <span className="font-bold break-all">{reference}</span>
      </p>
    </>
  );
}

function Methods({
  kind,
  payToken,
  order,
  onOrder,
  heading,
  payment: { busy, failure, start },
  locked,
}: {
  kind: "course" | "pass";
  payToken: string;
  order: CheckoutOrder;
  onOrder: (order: CheckoutOrder) => void;
  heading: HeadingRef;
  payment: ReturnType<typeof useStartPayment>;
  /** The order is being replaced, so it must not be paid. */
  locked: boolean;
}) {
  const t = useTranslations("Learn.pay");
  const tStart = useTranslations("Checkout.start");
  const [picked, setPicked] = useState<PaymentMethod>("khqr");
  const [sending, setSending] = useState(false);
  const step = checkoutStep(order);
  const running = step === "start" ? null : order.payment!.method;
  const method = running ?? (order.methods.includes(picked) ? picked : order.methods[0]!);
  const again = order.payment?.status === "expired" && order.payment.method === "khqr";

  return (
    <>
      {order.methods.length > 1 ? (
        <div
          role="group"
          aria-label={t("method")}
          className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1"
        >
          {order.methods.map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={method === m}
              aria-disabled={busy || sending || locked}
              onClick={() => {
                if (busy || sending || locked || m === method) return;
                if (running) void start(m);
                else setPicked(m);
              }}
              className={cn(
                "min-h-[78px] cursor-pointer rounded-[14px] border-2 px-[18px] py-3.5 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring",
                method === m
                  ? "border-ink bg-lms-bg"
                  : "border-lms-line bg-white hover:border-lms-control",
              )}
            >
              <span className="block text-[17px] font-bold">{t(`methods.${m}.name`)}</span>
              <span className="mt-1 block text-sm text-lms-muted">{t(`methods.${m}.note`)}</span>
            </button>
          ))}
        </div>
      ) : null}
      {running ? (
        <p className="mt-3 text-sm leading-normal text-lms-muted">{t("switchHint")}</p>
      ) : null}
      {failure ? <Failure>{tStart(`failure.${failure}`)}</Failure> : null}
      <div className="mt-8">
        {step === "start" ? (
          <>
            <Heading headingRef={heading}>
              {tStart(again ? "againTitle" : method === "khqr" ? "title" : "bankOnlyTitle")}
            </Heading>
            <p className="mt-2.5 text-base leading-[1.6] text-lms-body">
              {tStart(again ? "againText" : method === "khqr" ? "text" : "bankOnlyText")}
            </p>
            {order.payBy ? (
              <Deadline at={order.payBy} message={(time) => tStart("payBy", { time })} />
            ) : null}
            <AgreementLine kind="pay" className="mt-6 -mb-3 text-lms-muted" />
            <Button
              className={cn(RED, "mt-6 h-12")}
              aria-disabled={busy || locked}
              onClick={() => {
                if (!locked) void start(method);
              }}
            >
              {method === "khqr"
                ? tStart(busy ? "starting" : again ? "again" : "pay")
                : tStart(busy ? "bank_transfer.starting" : "bank_transfer.pay")}
            </Button>
          </>
        ) : step === "scan" ? (
          <Scan kind={kind} payToken={payToken} order={order} onOrder={onOrder} heading={heading} />
        ) : (
          // The method is changed above, so its own button is left out.
          <Transfer
            payToken={payToken}
            order={{ ...order, methods: [] }}
            onOrder={onOrder}
            headingRef={heading}
            onSending={setSending}
          />
        )}
      </div>
    </>
  );
}

function Scan({
  kind,
  payToken,
  order,
  onOrder,
  heading,
}: {
  kind: "course" | "pass";
  payToken: string;
  order: CheckoutOrder;
  onOrder: (order: CheckoutOrder) => void;
  heading: HeadingRef;
}) {
  const t = useTranslations("Learn.pay");
  const tScan = useTranslations("Checkout.scan");
  const offline = usePolling(payToken, onOrder);
  const { amountCents, khqr: code, id } = order.payment!;
  const khqr = code!;
  const amount = price(amountCents);
  return (
    <div className="flex flex-wrap items-center gap-x-9 gap-y-7">
      <div className="w-[232px] rounded-[18px] border border-lms-control p-4 text-center max-[701px]:mx-auto">
        {/* A data URL from the API: next/image has nothing to optimize. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={khqr.qrImage}
          alt={tScan("qrAlt", { amount })}
          width={198}
          height={198}
          className="aspect-square w-full"
        />
        <p className="mt-2.5 text-sm font-bold">{khqr.merchantName}</p>
      </div>
      <div className="min-w-0 flex-[1_1_240px]">
        <Heading headingRef={heading}>{t("scanTitle")}</Heading>
        <p className="mt-2.5 text-base leading-[1.6] text-lms-body">
          {t.rich(`${kind}.scanText`, { amount, b: (text) => <strong>{text}</strong> })}
        </p>
        {khqr.deeplink ? (
          <Button asChild className={cn(RED, "mt-5 h-12")}>
            <a href={khqr.deeplink}>{tScan("openApp")}</a>
          </Button>
        ) : null}
        <p className="mt-4 text-[15px] font-bold">
          <Countdown key={khqr.expiresAt} until={khqr.expiresAt} />
        </p>
        <p role="status" className="mt-2 text-sm leading-normal text-lms-muted">
          {tScan(offline ? "offline" : "waiting")}
        </p>
        <p className="mt-2 text-sm text-lms-muted">
          {tScan("paymentId")} <span className="font-bold">{id}</span>
        </p>
      </div>
    </div>
  );
}

function Message({
  icon,
  title,
  text,
  headingRef,
  focus = false,
  children,
}: {
  icon: "done" | "wait" | "info";
  title: string;
  text: ReactNode;
  headingRef?: HeadingRef;
  /** Takes the focus as it appears. */
  focus?: boolean;
  children?: ReactNode;
}) {
  const own = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) own.current?.focus();
  }, [focus]);
  const Icon = { done: CircleCheckIcon, wait: ClockIcon, info: InfoIcon }[icon];
  return (
    <section className="mx-auto my-12 max-w-[640px] text-center">
      <Icon
        aria-hidden="true"
        strokeWidth={1.8}
        className={cn("mx-auto size-16", icon === "done" ? "text-lms-green" : "text-lms-tax")}
      />
      <h1
        ref={headingRef ?? own}
        tabIndex={-1}
        className="mt-[22px] text-[44px] leading-[1.08] font-bold tracking-[-1.1px] outline-none max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]"
      >
        {title}
      </h1>
      <div className="mt-3.5 text-[18px] leading-[1.6] text-lms-body">{text}</div>
      <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>
    </section>
  );
}

function Go({ href, main = false, children }: { href: string; main?: boolean; children: string }) {
  return (
    <Button
      asChild
      variant={main ? "default" : "outline"}
      className={
        main
          ? cn(RED, "h-12")
          : "h-12 border-lms-control bg-white px-[22px] text-[15px] font-bold hover:border-lms-control"
      }
    >
      <Link href={href}>{children}</Link>
    </Button>
  );
}

/** A payment that staff check, and an order that can no longer be paid. */
function Ended({
  kind,
  payToken,
  order,
  onOrder,
  heading,
}: {
  kind: "course" | "pass";
  payToken: string;
  order: CheckoutOrder;
  onOrder: (order: CheckoutOrder) => void;
  heading: HeadingRef;
}) {
  const t = useTranslations("Learn.pay");
  const tResult = useTranslations("Checkout.result");
  const tCheckout = useTranslations("Checkout");
  const { paymentStatus, payment, reference } = order;
  const waiting = checkoutStep(order) === "checking";
  const key = waiting
    ? paymentStatus === "pending_verification"
      ? "transferSent"
      : "checking"
    : paymentStatus === "failed"
      ? "rejected"
      : paymentStatus === "expired"
        ? "closed"
        : "refunded";
  return (
    <Message
      icon={waiting ? "wait" : "info"}
      title={tResult(`${key}.title`)}
      headingRef={heading}
      text={
        <>
          <p>{key === "rejected" ? t("rejected") : tResult(`${key}.text`)}</p>
          {waiting ? <p className="mt-2">{t(`${kind}.notYet`)}</p> : null}
          <p className="mt-3 text-[15px]">
            {t("reference")} <span className="font-bold break-all">{reference}</span>
            {payment ? (
              <>
                {" · "}
                {tCheckout("scan.paymentId")} <span className="font-bold">{payment.id}</span>
              </>
            ) : null}
          </p>
          {waiting ? <Waiting payToken={payToken} onOrder={onOrder} /> : null}
        </>
      }
    >
      <Go href={waiting ? "/learn" : "/contact#inquiry"} main={waiting}>
        {waiting ? t("toLearning") : tCheckout("contact")}
      </Go>
      {waiting ? null : (
        // The page asks for a new order as it loads.
        <Button
          variant="outline"
          className="h-12 border-lms-control bg-white px-[22px] text-[15px] font-bold hover:border-lms-control"
          onClick={() => window.location.reload()}
        >
          {t("startAgain")}
        </Button>
      )}
    </Message>
  );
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
    <p role="status" className="mt-3 text-[15px] empty:hidden">
      {offline ? t("offline") : null}
    </p>
  );
}

/** What was paid for, read again once the payment is in. Null until the answer is there. */
function useFresh<T>(read: () => Promise<T>, before: T, justPaid: boolean) {
  const [fresh, setFresh] = useState<T | null>(justPaid ? null : before);
  useEffect(() => {
    if (!justPaid) return;
    let active = true;
    // The payment is safe without it: the page then leaves out the date and the first lesson.
    read().then(
      (now) => active && setFresh(now),
      () => {},
    );
    return () => {
      active = false;
    };
  }, [justPaid, read]);
  return fresh;
}

function CourseDone({
  course,
  justPaid,
  free = false,
}: {
  course: OnlineCourse;
  justPaid: boolean;
  /** A code took the whole price off, so there is no receipt. */
  free?: boolean;
}) {
  const t = useTranslations("Learn.pay");
  const tHome = useTranslations("Learn.home");
  const date = useShortDate();
  const read = useCallback(() => getOnlineCourse(course.code), [course.code]);
  const now = useFresh(read, course, justPaid);
  const own = now && ownAccess(now);
  if (!justPaid && !own)
    return (
      <Message icon="info" title={t("notForSale")} text={<p>{tHome("locked.revoked")}</p>}>
        <Go href="/contact#inquiry" main>
          {t("contact")}
        </Go>
        <Go href="/learn">{t("toLearning")}</Go>
      </Message>
    );
  return (
    <Message
      icon="done"
      focus={justPaid}
      title={t("course.done")}
      text={
        <p>
          {own?.expiresAt ? `${t("course.until", { date: date(own.expiresAt) })} ` : ""}
          {justPaid && !free ? t("receipt") : ""}
        </p>
      }
    >
      <Go href={now?.next ? stepHref(now.code, now.next) : `/learn/courses/${course.code}`} main>
        {t("startLearning")}
      </Go>
      <Go href="/learn">{t("toLearning")}</Go>
    </Message>
  );
}

function PassDone({ library, justPaid }: { library: Library; justPaid: boolean }) {
  const t = useTranslations("Learn.pay");
  const tPass = useTranslations("Learn.pass");
  const locale = useLocale();
  const date = useShortDate();
  const now = useFresh(getLibrary, library, justPaid);
  if (!justPaid && !library.pass)
    return (
      <Message icon="info" title={tPass("notOnSale")} text={<p>{tPass("buyAlone")}</p>}>
        <Go href="/learn/library" main>
          {tPass("browse")}
        </Go>
      </Message>
    );
  const pass = now?.pass;
  return (
    <Message
      icon="done"
      focus={justPaid}
      title={t("pass.done")}
      text={
        <p>
          {pass
            ? `${t("pass.until", {
                categories: categoriesOf(library, locale),
                date: date(pass.currentPeriodEnd),
              })} `
            : ""}
          {justPaid ? t("receipt") : ""}
        </p>
      }
    >
      <Go href="/learn/library?access=open" main>
        {t("startLearning")}
      </Go>
      <Go href="/learn">{t("toLearning")}</Go>
    </Message>
  );
}

export function PaySkeleton() {
  const t = useTranslations("Learn.pay");
  return (
    <div role="status" aria-label={t("loading")} className="mx-auto max-w-[1056px] animate-pulse">
      <div className="h-12 w-full max-w-[460px] rounded-xl bg-lms-track" />
      <div className="mt-8 flex flex-wrap items-start gap-8">
        <div className={cn(CARD, "h-[440px] flex-[999_1_540px] max-[701px]:basis-full")} />
        <div className={cn(CARD, "h-[280px] flex-[1_1_320px] max-[701px]:basis-full")} />
      </div>
    </div>
  );
}
