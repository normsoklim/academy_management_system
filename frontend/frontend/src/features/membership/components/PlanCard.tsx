"use client";

import { CheckIcon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { checkoutHref } from "@/features/checkout/api";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import {
  getMembershipPlan,
  getMyMembership,
  joinMembership,
  type Membership,
  type PublicPlan,
} from "../api";
import { useMemberPercent } from "./MemberPercent";

const benefits = ["discount", "memberPrice", "automatic", "manage"] as const;

function PlanFrame({
  price,
  note,
  children,
}: {
  price: ReactNode;
  note: string;
  children: ReactNode;
}) {
  const t = useTranslations("Membership.plan");
  const [percent] = useMemberPercent();
  return (
    <div className="w-full max-w-md rounded-[1.75rem] border border-border bg-card p-8 shadow-[0_30px_60px_rgb(37_36_34/0.08)] md:p-9">
      <div className="flex items-center justify-between gap-4">
        <h2 className="eyebrow text-muted-foreground">{t("label")}</h2>
        <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand-deep">
          {t("period")}
        </span>
      </div>
      <p className="mt-6 text-5xl font-bold tracking-tight">{price}</p>
      <p className="mt-2 text-sm text-muted-foreground">{note}</p>
      <ul className="mt-6 flex flex-col gap-3.5 border-t border-border pt-6">
        {benefits.map((key) => (
          <li key={key} className="flex gap-3 leading-snug">
            <CheckIcon
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-status-open"
              strokeWidth={2.6}
            />
            {t(`benefits.${key}`, { percent })}
          </li>
        ))}
      </ul>
      <div className="mt-7">{children}</div>
    </div>
  );
}

/** Phase 1 card, also shown while no price is set (D55). */
function ComingSoon() {
  const t = useTranslations("Membership.plan");
  return (
    <PlanFrame price={t("price")} note={t("priceNote")}>
      <p className="rounded-full bg-charcoal px-5 py-3.5 text-center text-sm font-bold text-white">
        {t("status")}
      </p>
    </PlanFrame>
  );
}

type Loaded = { plan: PublicPlan | null; membership: Membership | null };

// P2.2-06: price and Join for a visitor, a student and a member. The flag is a build-time constant.
export function PlanCard() {
  return features.membership ? <LivePlanCard /> : <ComingSoon />;
}

function LivePlanCard() {
  const t = useTranslations("Membership.plan");
  const { status, user } = useSession();
  const isStudent = user?.role === "student";
  const [data, setData] = useState<Loaded | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [, setPercent] = useMemberPercent();

  useEffect(() => {
    if (status === "loading" || status === "error") return;
    let active = true;
    Promise.all([
      getMembershipPlan(),
      isStudent ? getMyMembership() : Promise.resolve({ membership: null }),
    ]).then(
      ([{ plan }, { membership }]) => {
        if (!active) return;
        setData({ plan, membership });
        if (plan) setPercent(plan.discountPercent);
      },
      () => active && setData("error"),
    );
    return () => {
      active = false;
    };
  }, [status, isStudent, attempt, setPercent]);

  if (status === "error" || data === "error") {
    return (
      <PlanFrame price="—" note={t("loadError")}>
        <Button
          size="lg"
          variant="secondary"
          className="w-full"
          onClick={() => {
            if (status === "error") return window.location.reload();
            setData(null);
            setAttempt((n) => n + 1);
          }}
        >
          {t("retry")}
        </Button>
      </PlanFrame>
    );
  }
  if (!data) {
    return (
      <PlanFrame
        price={
          <span
            aria-hidden="true"
            className="block h-12 w-40 animate-pulse rounded-lg bg-muted motion-reduce:animate-none"
          />
        }
        note={t("loading")}
      >
        <div aria-hidden="true" className="h-12 animate-pulse rounded-full bg-muted" />
      </PlanFrame>
    );
  }

  const { plan, membership } = data;
  // Someone who already has a membership still sees its status when the plan is closed to new members.
  const current = membership && membership.status !== "expired" ? membership : null;
  if (!plan && !current) return <ComingSoon />;

  return (
    <PlanFrame price={formatCents(plan?.priceCents ?? current!.priceCents)} note={t("billing")}>
      {current ? (
        <MemberStatus membership={current} />
      ) : status === "signed-out" ? (
        <VisitorActions />
      ) : isStudent ? (
        <JoinButton
          expired={membership?.status === "expired"}
          onJoined={(joined) => setData({ plan, membership: joined })}
          onStale={() => setAttempt((n) => n + 1)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{t("staff")}</p>
      )}
    </PlanFrame>
  );
}

function VisitorActions() {
  const t = useTranslations("Membership.plan");
  const locale = useLocale();
  return (
    <>
      <Button asChild size="lg" className="w-full">
        <Link href={`/login?next=${encodeURIComponent(`/${locale}/membership`)}`}>
          {t("loginToJoin")}
        </Link>
      </Button>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link href="/register" className="font-bold text-brand-deep hover:underline">
          {t("createAccount")}
        </Link>
      </p>
    </>
  );
}

function JoinButton({
  expired,
  onJoined,
  onStale,
}: {
  expired: boolean;
  onJoined: (membership: Membership) => void;
  onStale: () => void;
}) {
  const t = useTranslations("Membership.plan");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function join() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      onJoined((await joinMembership()).membership);
    } catch (e) {
      setBusy(false);
      // 409: joined in another tab, or the plan was closed. Show what is true now.
      if (e instanceof ApiError && e.status === 409) onStale();
      else setFailed(true);
    }
  }

  return (
    <>
      {expired ? <p className="mb-4 text-sm">{t("expired")}</p> : null}
      <Button size="lg" className="w-full" aria-disabled={busy} onClick={() => void join()}>
        {busy ? t("joining") : t("join")}
      </Button>
      {failed ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-destructive">
          {t("joinError")}
        </p>
      ) : null}
    </>
  );
}

function MemberStatus({ membership }: { membership: Membership }) {
  const t = useTranslations("Membership.plan");
  const format = useFormatter();
  const ref = useRef<HTMLDivElement>(null);
  const { status } = membership;
  const ends = status === "grace" ? membership.graceUntil : membership.currentPeriodEnd;
  const date = ends
    ? format.dateTime(new Date(ends), { dateStyle: "long", timeZone: "Asia/Phnom_Penh" })
    : "";

  // The Join button that had focus is gone, so move focus to the result.
  useEffect(() => {
    if (status === "pending_payment" && document.activeElement === document.body)
      ref.current?.focus({ preventScroll: true });
  }, [status]);

  if (status === "expired") return null;
  return (
    <div ref={ref} tabIndex={-1} className="rounded-2xl bg-cream p-5 outline-none">
      <p className="font-bold">{t(`member.${status}.title`)}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">
        {t(`member.${status}.text`, { date })}
      </p>
      {features.payments && status === "pending_payment" && membership.payToken ? (
        <Button asChild size="lg" className="mt-4 w-full">
          <Link href={checkoutHref(membership.payToken)}>{t("pay")}</Link>
        </Button>
      ) : null}
      {membership.benefitActive ? (
        <Button asChild size="lg" className="mt-4 w-full">
          <Link href="/courses">{t("browse")}</Link>
        </Button>
      ) : null}
      <Button asChild size="lg" variant="secondary" className="mt-3 w-full">
        <Link href="/account/membership">{t("manage")}</Link>
      </Button>
    </div>
  );
}
