"use client";

import { AwardIcon, BanIcon, CircleCheckIcon, DownloadIcon, LinkIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { getCertificatePdf } from "@/features/admin/certificates/api";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { saveFile } from "@/lib/api/documents";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

import { errorStatus } from "../../auth/components/FormParts";
import { getMyCertificates, type MyCertificate, type MyCertificatesPage } from "../certificates";
import { AccountError, AccountSkeleton, SignedOutCard } from "./AccountParts";

// `query` is the page the answer belongs to, so a page change shows the skeleton at once.
type Loaded = { query: string; data: MyCertificatesPage | "error" };

// P2.5-12: the student's certificates, with PDF download and a link others can check.
export function MyCertificates() {
  const t = useTranslations("Account.certificates");
  const tc = useTranslations("Catalog");
  const session = useSession();
  const query = useSearchParams().get("page") ?? "1";
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (session.status !== "signed-in") return;
    let active = true;
    getMyCertificates({ page: Number(query) || 1 }).then(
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

  const { certificates, total, page, pageSize } = loaded.data;
  return (
    <div>
      <h2 className="text-2xl font-bold sm:text-3xl">{t("title")}</h2>
      <p className="mt-2 max-w-[640px] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
        {t("lead")}
      </p>
      {certificates.length === 0 ? (
        <div className="mt-7 max-w-[640px] rounded-[24px] border border-dashed border-[#DDD8D0] bg-card p-8 text-center">
          <span
            aria-hidden="true"
            className="mx-auto grid size-14 place-items-center rounded-2xl bg-cream text-brand-deep"
          >
            <AwardIcon className="size-6" />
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
            {certificates.map((c) => (
              <li key={c.number}>
                <CertificateCard certificate={c} />
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            totalPages={Math.ceil(total / pageSize)}
            hrefFor={(n) => (n > 1 ? `/account/certificates?page=${n}` : "/account/certificates")}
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

function CertificateCard({ certificate: c }: { certificate: MyCertificate }) {
  const t = useTranslations("Account.certificates");
  const format = useFormatter();
  const [failure, setFailure] = useState<"revoked" | "generic" | null>(null);
  const [copied, setCopied] = useState<"copied" | "copyFailed" | null>(null);
  const [downloading, setDownloading] = useState(false);
  const valid = c.status === "valid";
  const options = { dateStyle: "long", timeZone: "Asia/Phnom_Penh" } as const;
  const date = (iso: string) => format.dateTime(new Date(iso), options);
  const StatusIcon = valid ? CircleCheckIcon : BanIcon;

  async function download() {
    setFailure(null);
    setDownloading(true);
    try {
      saveFile(await getCertificatePdf(c.number), `${c.number}.pdf`);
    } catch (e) {
      if (errorStatus(e) === 401) return;
      const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : "";
      setFailure(code === "certificate_revoked" ? "revoked" : "generic");
    } finally {
      setDownloading(false);
    }
  }

  async function copy() {
    setCopied(null);
    try {
      await navigator.clipboard.writeText(c.verificationUrl);
      setCopied("copied");
    } catch {
      setCopied("copyFailed");
    }
  }

  const rows = [
    [t("number"), c.number],
    [t("dates"), format.dateTimeRange(new Date(c.startsAt), new Date(c.endsAt), options)],
    [t("issued"), date(c.issuedAt)],
    ...(c.revokedAt ? [[t("revokedOn"), date(c.revokedAt)]] : []),
  ];

  return (
    <article className="rounded-[24px] border border-border bg-card p-5 shadow-[0_24px_50px_-36px_rgb(37_36_34/0.35)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-muted-foreground">{c.courseCode}</p>
          <h3 className="mt-1 text-lg leading-snug font-bold">{c.courseTitle}</h3>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold",
            valid ? "bg-status-open-soft text-status-open" : "bg-destructive/10 text-destructive",
          )}
        >
          <StatusIcon aria-hidden="true" className="size-3.5" />
          {t(`status.${c.status}`)}
        </span>
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-t border-border pt-4 text-sm">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 font-bold">{value}</dd>
          </div>
        ))}
      </dl>
      {valid ? null : <p className="mt-4 text-sm leading-relaxed">{t("revokedText")}</p>}
      <div className="mt-4 flex flex-wrap gap-2.5">
        {valid ? (
          <>
            <Button disabled={downloading} onClick={() => void download()}>
              <DownloadIcon aria-hidden="true" />
              {t("download")}
              <span className="sr-only"> {c.number}</span>
            </Button>
            <Button variant="secondary" onClick={() => void copy()}>
              <LinkIcon aria-hidden="true" />
              {t("copy")}
              <span className="sr-only"> {c.number}</span>
            </Button>
          </>
        ) : null}
        <Button asChild variant="secondary">
          <Link href={new URL(c.verificationUrl).pathname}>
            {t("view")}
            <span className="sr-only"> {c.number}</span>
          </Link>
        </Button>
      </div>
      <p role="status" className="mt-3 text-sm font-semibold empty:hidden">
        {copied ? t(copied) : null}
      </p>
      <p role="alert" className="mt-3 text-sm font-semibold text-destructive empty:hidden">
        {failure ? t(`failure.${failure}`) : null}
      </p>
    </article>
  );
}
