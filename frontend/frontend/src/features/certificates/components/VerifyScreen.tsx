"use client";

import {
  AlertTriangleIcon,
  BanIcon,
  CircleCheckIcon,
  ClockIcon,
  SearchXIcon,
  type LucideIcon,
} from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/features/auth/components/FormParts";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { verifyCertificate, type Lookup, type VerifiedCertificate } from "../api";
import { verifyHref } from "../parse";

const CARD =
  "max-w-[640px] rounded-[24px] border border-border bg-card p-5 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-8";

export function VerifyScreen() {
  const { token } = useParams<{ token?: string }>();
  const number = useSearchParams().get("number")?.trim();
  if (token) return <Result key={token} lookup={{ token }} />;
  if (number) return <Result key={number} lookup={{ number }} />;
  return <CheckForm />;
}

function CheckForm() {
  const t = useTranslations("Verify.form");
  const router = useRouter();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const href = verifyHref(String(new FormData(event.currentTarget).get("code")));
    if (href) return router.push(href);
    setError(t("required"));
    event.currentTarget.querySelector("input")?.focus();
  }

  return (
    <form noValidate onSubmit={submit} className={CARD}>
      <Field
        id="verify-code"
        name="code"
        label={t("label")}
        error={error}
        required
        maxLength={500}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-describedby={error ? "verify-code-error verify-code-hint" : "verify-code-hint"}
        onChange={() => setError("")}
      />
      <p id="verify-code-hint" className="mt-2 text-sm text-muted-foreground">
        {t("hint")}
      </p>
      <Button type="submit" size="lg" className="mt-5 w-full sm:w-auto">
        {t("submit")}
      </Button>
    </form>
  );
}

type Outcome = VerifiedCertificate | "notFound" | "rateLimited" | "error";

function Result({ lookup }: { lookup: Lookup }) {
  const t = useTranslations("Verify");
  const [outcome, setOutcome] = useState<Outcome>();
  const [attempt, setAttempt] = useState(0);
  const value = "token" in lookup ? lookup.token : lookup.number;
  const byToken = "token" in lookup;

  useEffect(() => {
    let active = true;
    verifyCertificate(byToken ? { token: value } : { number: value }).then(
      ({ certificate }) => active && setOutcome(certificate),
      (e) => {
        if (!active) return;
        const status = e instanceof ApiError ? e.status : 0;
        setOutcome(status === 404 ? "notFound" : status === 429 ? "rateLimited" : "error");
      },
    );
    return () => {
      active = false;
      // A page kept alive by the router must not show an old answer again.
      setOutcome(undefined);
    };
  }, [attempt, byToken, value]);

  const retry = () => {
    setOutcome(undefined);
    setAttempt((n) => n + 1);
  };

  if (!outcome)
    return (
      <div role="status" className={cn(CARD, "animate-pulse")}>
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
        <div className="mt-4 h-8 w-40 rounded-lg bg-muted" />
        <div className="mt-4 h-24 rounded-lg bg-muted/70" />
      </div>
    );

  const another = (
    <Button asChild variant="secondary" size="lg">
      <Link href="/verify">{t("another")}</Link>
    </Button>
  );

  if (typeof outcome === "string")
    return (
      <Panel
        key={outcome}
        Icon={
          outcome === "notFound"
            ? SearchXIcon
            : outcome === "rateLimited"
              ? ClockIcon
              : AlertTriangleIcon
        }
        tone={
          outcome === "error"
            ? "bg-destructive/10 text-destructive"
            : "bg-status-closed-soft text-status-closed"
        }
        title={t(`${outcome}.title`)}
        text={t(`${outcome}.text`)}
      >
        <div className="mt-5 flex flex-wrap gap-2.5">
          {outcome === "notFound" ? (
            <Button asChild size="lg">
              <Link href="/contact">{t("contact")}</Link>
            </Button>
          ) : (
            <Button size="lg" onClick={retry}>
              {t("retry")}
            </Button>
          )}
          {another}
        </div>
      </Panel>
    );

  const valid = outcome.status === "valid";
  return (
    <Panel
      Icon={valid ? CircleCheckIcon : BanIcon}
      tone={valid ? "bg-status-open-soft text-status-open" : "bg-destructive/10 text-destructive"}
      className={valid ? "border-status-open" : "border-2 border-dashed border-destructive"}
      title={t(`${outcome.status}.title`)}
      text={t(`${outcome.status}.text`)}
    >
      <Details certificate={outcome} number={byToken ? undefined : value.toUpperCase()} />
      {byToken ? null : (
        <p className="mt-4 rounded-xl bg-cream p-4 text-sm leading-relaxed">{t("numberNote")}</p>
      )}
      <div className="mt-5">{another}</div>
    </Panel>
  );
}

function Panel({
  Icon,
  tone,
  title,
  text,
  className,
  children,
}: {
  Icon: LucideIcon;
  tone: string;
  title: string;
  text: string;
  className?: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className={cn(CARD, className)}>
      <span aria-hidden="true" className={cn("grid size-12 place-items-center rounded-2xl", tone)}>
        <Icon className="size-6" />
      </span>
      <h2 ref={heading} tabIndex={-1} className="mt-4 text-2xl font-bold outline-none">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}

function Details({
  certificate: c,
  number,
}: {
  certificate: VerifiedCertificate;
  number?: string;
}) {
  const t = useTranslations("Verify.fields");
  const format = useFormatter();
  const options = { dateStyle: "long", timeZone: "Asia/Phnom_Penh" } as const;
  const date = (iso: string) => format.dateTime(new Date(iso), options);
  const rows = [
    [t("number"), number],
    [t("name"), c.studentName],
    [t("course"), c.courseTitle],
    [t("code"), c.courseCode],
    [
      t("dates"),
      c.startsAt && c.endsAt
        ? format.dateTimeRange(new Date(c.startsAt), new Date(c.endsAt), options)
        : null,
    ],
    [t("issued"), date(c.issuedAt)],
    [t("revoked"), c.revokedAt ? date(c.revokedAt) : null],
  ];
  return (
    <dl className="mt-5 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
      {rows.map(([label, value]) =>
        value ? (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-bold break-words">{value}</dd>
          </div>
        ) : null,
      )}
    </dl>
  );
}
