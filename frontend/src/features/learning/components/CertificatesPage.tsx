"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { encode } from "uqr";

import { Button } from "@/components/ui/button";
import { getCertificatePdf } from "@/features/admin/certificates/api";
import { errorStatus } from "@/features/auth/components/FormParts";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { saveFile } from "@/lib/api/documents";
import { cn } from "@/lib/utils";

import {
  getLearningCertificates,
  type LearningCertificate,
  type LearningCertificates,
  type LearningCourse,
} from "../api";
import { useLongDate, useShortDate } from "../format";
import { stepHref } from "../steps";
import { LearnPage } from "./LearnPage";
import { CATEGORY_BG } from "./StepTrack";

const LINK =
  "inline-flex min-h-11 items-center rounded text-[15px] font-bold text-lms-red-deep underline outline-none hover:text-lms-red focus-visible:ring-3 focus-visible:ring-ring";

// LMS design screen 8 (P3.4-06 / P3.0-07h): the certificates earned by online courses.
export function CertificatesPage() {
  const t = useTranslations("Learn.certificates");
  return (
    <LearnPage
      title={t("title")}
      load={getLearningCertificates}
      skeleton={<CertificatesSkeleton />}
    >
      {(data) => <Content {...data} />}
    </LearnPage>
  );
}

function Content({ certificates, next }: LearningCertificates) {
  const t = useTranslations("Learn.certificates");
  return (
    <>
      <h1 className="text-[44px] leading-[1.08] font-bold tracking-[-1.1px] max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]">
        {t("title")}
      </h1>
      {certificates.length === 0 ? (
        <div className="mt-8 max-w-[640px] rounded-[20px] border border-lms-line bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold">{t("emptyTitle")}</h2>
          <p className="mt-2 text-[15px] leading-normal text-lms-muted">{t("emptyText")}</p>
          <Link href="/learn/library" className={cn(LINK, "mt-4")}>
            {t("browse")}
          </Link>
        </div>
      ) : (
        <div className="mt-8 flex flex-col gap-16">
          {certificates.map((certificate) => (
            <CertificateView key={certificate.number} certificate={certificate} />
          ))}
        </div>
      )}
      {next ? <NextSection course={next} /> : null}
    </>
  );
}

function CertificateView({ certificate }: { certificate: LearningCertificate }) {
  const t = useTranslations("Learn.certificates");
  const tFooter = useTranslations("Footer");
  const longDate = useLongDate();
  const shortDate = useShortDate();
  const [downloading, setDownloading] = useState(false);
  const [failure, setFailure] = useState<"revoked" | "generic" | null>(null);
  const [copied, setCopied] = useState<"copied" | "copyFailed" | null>(null);
  const valid = certificate.status === "valid";

  async function download() {
    setFailure(null);
    setDownloading(true);
    try {
      saveFile(await getCertificatePdf(certificate.number), `${certificate.number}.pdf`);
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
      await navigator.clipboard.writeText(certificate.verificationUrl);
      setCopied("copied");
    } catch {
      setCopied("copyFailed");
    }
  }

  // The certificate is white with wide margins, so the code needs no border of its own.
  const qr = encode(certificate.verificationUrl, { ecc: "M", border: 0 });
  const headingId = `certificate-${certificate.number}`;
  return (
    <article aria-labelledby={headingId} className="flex flex-wrap items-start gap-x-12 gap-y-10">
      <figure className="min-w-0 flex-[999_1_640px]">
        <div className="@container flex aspect-[297/210] overflow-hidden border border-lms-rule bg-white">
          <div
            className={cn(
              "flex w-[15%] flex-col items-center justify-between py-[5cqw] text-white",
              CATEGORY_BG[certificate.category],
            )}
          >
            <span className="text-[5cqw] leading-none font-bold tracking-[-0.03em]">
              {certificate.category}
            </span>
            <div
              aria-hidden="true"
              className="mt-[4cqw] flex w-[1.2cqw] flex-1 flex-col gap-[0.7cqw]"
            >
              {Array.from({ length: 8 }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "flex-1 rounded-[1cqw] bg-white",
                    (i === 3 || i === 6) && "mt-[1.2cqw]",
                  )}
                />
              ))}
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col px-[5.5cqw] py-[5cqw]">
            <div className="text-[2.1cqw] leading-[1.2] font-bold">{tFooter("academyName")}</div>
            <div className="mt-[7cqw] text-[1.9cqw] text-lms-muted">{t("completion")}</div>
            {/* Long names get smaller, so the dates and the QR code stay on the certificate. */}
            <div
              style={{
                fontSize: `${Math.max(3, Math.min(7, 110 / certificate.studentName.length))}cqw`,
              }}
              className="mt-[1cqw] leading-[1.05] font-bold tracking-[-0.03em] break-words"
            >
              {certificate.studentName}
            </div>
            <div className="mt-[2.4cqw] max-w-[52cqw] text-[2cqw] leading-[1.5]">
              {t.rich("award", {
                lessons: certificate.lessons,
                quizzes: certificate.quizzes,
                title: certificate.courseTitle,
                code: certificate.courseCode,
                trainer: certificate.trainerName,
                strong: (chunks) => <strong>{chunks}</strong>,
              })}
            </div>
            <div className="mt-auto flex items-end justify-between gap-[3cqw]">
              <div className="text-[1.7cqw] leading-[1.6]">
                <div>{t("finishedOn", { date: longDate(certificate.completedAt) })}</div>
                <div>{t("issuedOn", { date: longDate(certificate.issuedAt) })}</div>
                <div className="font-mono font-semibold">{certificate.number}</div>
              </div>
              {/* Empty until the Academic Team names the signer (D27). */}
              <div className="ml-auto w-[22cqw] border-t border-lms-muted pt-[0.8cqw] text-[1.6cqw] leading-[1.2] text-lms-muted">
                {t("signature")}
              </div>
              <svg
                role="img"
                aria-label={t("qr")}
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                shapeRendering="crispEdges"
                className="size-[11cqw] shrink-0"
              >
                <path
                  d={qr.data
                    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
                    .join("")}
                  fill="#252422"
                />
              </svg>
            </div>
          </div>
        </div>
        <figcaption className="sr-only">
          {t("caption", { number: certificate.number, title: certificate.courseTitle })}
        </figcaption>
      </figure>

      <div className="min-w-0 flex-[1_1_320px]">
        <h2 id={headingId} className="text-[26px] leading-[1.2] font-bold tracking-[-0.4px]">
          {certificate.courseTitle}
        </h2>
        <dl className="mt-5 grid grid-cols-[100px_minmax(0,1fr)] gap-x-3.5 gap-y-2.5 text-base">
          <dt className="text-lms-muted">{t("statusLabel")}</dt>
          <dd className={cn("font-bold", valid ? "text-lms-green" : "text-lms-red-deep")}>
            {t(`status.${certificate.status}`)}
          </dd>
          <dt className="text-lms-muted">{t("issuedLabel")}</dt>
          <dd className="font-semibold">{shortDate(certificate.issuedAt)}</dd>
          {certificate.revokedAt ? (
            <>
              <dt className="text-lms-muted">{t("revokedOn")}</dt>
              <dd className="font-semibold">{shortDate(certificate.revokedAt)}</dd>
            </>
          ) : null}
          <dt className="text-lms-muted">{t("numberLabel")}</dt>
          <dd className="font-mono text-[15px] font-semibold break-all">{certificate.number}</dd>
        </dl>

        {valid ? (
          <>
            <div className="mt-[26px] flex max-w-[320px] flex-col items-stretch gap-2.5">
              <Button
                type="button"
                disabled={downloading}
                onClick={() => void download()}
                className="h-auto min-h-12 rounded-full bg-lms-red px-[26px] py-3 text-base font-bold text-white shadow-none hover:bg-lms-red-deep"
              >
                {t("download")}
                <span className="sr-only"> {certificate.number}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void copy()}
                className="h-auto min-h-12 rounded-full border-lms-control bg-white px-[22px] py-3 text-[15px] font-bold text-ink shadow-none hover:border-lms-control hover:bg-white"
              >
                {copied === "copied" ? t("copied") : t("copy")}
                <span className="sr-only"> {certificate.number}</span>
              </Button>
            </div>
            <p role="status" className="sr-only">
              {copied === "copied" ? t("copyStatus") : null}
            </p>
            {failure ? (
              <p
                role="alert"
                className="mt-3 max-w-[320px] text-[15px] font-semibold text-lms-red-deep"
              >
                {t(failure === "revoked" ? "downloadRevoked" : "downloadFailed")}
              </p>
            ) : null}
            {copied === "copyFailed" ? (
              <p
                role="alert"
                className="mt-3 max-w-[320px] text-[15px] font-semibold text-lms-red-deep"
              >
                {t("copyFailed")}
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-6 max-w-[320px] text-[15px] leading-[1.5] text-lms-body">
            {t("revokedText")}
          </p>
        )}
        <p className="mt-4 max-w-[320px] text-[15px] leading-[1.5] text-lms-muted">
          {t("checkNote")}
        </p>
      </div>
    </article>
  );
}

function NextSection({ course }: { course: LearningCourse }) {
  const t = useTranslations("Learn.certificates");
  const c = course.certificate;
  const awaiting = c.status === "awaiting_approval";
  const rows = [
    { key: "lessons", name: t("progress.lessons"), done: c.lessonsDone, total: c.lessons },
    { key: "quizzes", name: t("progress.quizzes"), done: c.quizzesPassed, total: c.quizzes },
    {
      key: "final",
      name: t("progress.final"),
      done: c.finalQuiz === "passed" ? 1 : 0,
      total: 1,
    },
    // A course may have switched approval off while this one still waits for it.
    ...(c.approval || awaiting
      ? [
          {
            key: "approval",
            name: t("progress.approval"),
            done: c.status === "issued" ? 1 : 0,
            total: 1,
          },
        ]
      : []),
  ];
  const resume = !awaiting && course.next && !course.locked ? course.next : null;
  const href = resume
    ? stepHref(course.code, resume)
    : `/learn/courses/${encodeURIComponent(course.code)}`;

  return (
    <section
      aria-labelledby="next-course"
      className="mt-16 flex flex-wrap items-start gap-x-16 gap-y-7 border-t border-lms-rule pt-9"
    >
      <div className="min-w-0 flex-[1_1_340px]">
        <h2 id="next-course" className="text-[26px] leading-[1.2] font-bold tracking-[-0.4px]">
          {t("next", { title: course.title })}
        </h2>
        <p className="mt-2.5 max-w-[420px] text-base leading-[1.6] text-lms-body">
          {t(awaiting ? "nextAwaitingText" : c.approval ? "nextText" : "nextAutoText")}
        </p>
        <Button
          asChild
          className="mt-[22px] h-auto min-h-12 rounded-full bg-ink px-[26px] py-3 text-base font-bold text-white shadow-none hover:bg-lms-dark"
        >
          <Link href={href}>{t(resume ? "resumeCourse" : "openCourse")}</Link>
        </Button>
      </div>
      <ol className="min-w-0 flex-[1_1_520px]">
        {rows.map(({ key, name, done, total }) => (
          <li key={key} className="flex min-h-16 items-center gap-[18px] border-b border-lms-rule">
            <span className="flex-1 text-[17px] font-semibold">{name}</span>
            <span
              aria-hidden="true"
              className="hidden w-[150px] shrink-0 gap-[3px] min-[701px]:flex"
            >
              {Array.from({ length: total }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-2 flex-1 rounded-[3px]",
                    i < done ? CATEGORY_BG[course.category] : "bg-[#DDD8CF]",
                  )}
                />
              ))}
            </span>
            <span className="w-[74px] shrink-0 text-right text-[15px] text-lms-muted">
              {t("of", { done, total })}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function CertificatesSkeleton() {
  const t = useTranslations("Learn.certificates");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="h-11 w-full max-w-[420px] rounded-xl bg-lms-track" />
      <div className="mt-8 flex flex-wrap items-start gap-x-12 gap-y-10">
        <div className="aspect-[297/210] min-w-0 flex-[999_1_640px] rounded-[20px] bg-lms-track" />
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <div className="h-8 w-3/4 rounded-lg bg-lms-track" />
          <div className="h-24 w-full rounded-lg bg-lms-track" />
          <div className="h-12 w-full max-w-[320px] rounded-full bg-lms-track" />
          <div className="h-12 w-full max-w-[320px] rounded-full bg-lms-track" />
        </div>
      </div>
    </div>
  );
}
