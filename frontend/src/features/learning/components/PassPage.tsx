"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { getMembershipPlan, type PublicPlan } from "@/features/membership/api";
import { Link } from "@/i18n/navigation";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import { getLibrary, type LearningPass, type Library, type LibraryCourse } from "../api";
import { listOf, price, useLength, useShortDate } from "../format";
import { passFacts } from "../pass";
import { LearnPage } from "./LearnPage";
import { CATEGORY_BG } from "./StepTrack";

type Data = Library & { plan: PublicPlan | null };
type Facts = ReturnType<typeof passFacts>;

// The membership is only a column of the comparison, so the page works without its plan.
async function loadPass(): Promise<Data> {
  const [library, plan] = await Promise.all([
    getLibrary(),
    features.membership
      ? getMembershipPlan().then(
          (answer) => answer.plan,
          () => null,
        )
      : null,
  ]);
  return { ...library, plan };
}

const H2 = "mt-14 text-[26px] leading-[1.2] font-bold tracking-[-0.4px]";
const WIDE = "h-[54px] w-full px-[26px] text-base font-bold";

// LMS design screen 4 (P3.2-07): what the learning pass opens, and how it compares.
export function PassPage() {
  const t = useTranslations("Learn.pass");
  return (
    <LearnPage title={t("title")} load={loadPass} skeleton={<PassSkeleton />}>
      {(data) => <Content {...data} />}
    </LearnPage>
  );
}

function Content(data: Data) {
  const t = useTranslations("Learn.pass");
  const { pass } = data;
  const facts = passFacts(data);
  const { count, inPass, alone } = facts;
  return (
    <>
      <section className="flex flex-wrap items-center justify-between gap-x-16 gap-y-10 rounded-[28px] bg-lms-dark p-[clamp(28px,4vw,56px)] text-white">
        <div className="min-w-0 flex-[1_1_500px] max-[701px]:basis-full">
          <h1 className="text-[60px] leading-[1.03] font-bold tracking-[-1.8px] max-[701px]:text-[34px] max-[701px]:tracking-[-0.8px]">
            {count === null ? (
              t("title")
            ) : (
              <>
                {t("headline", { count })}
                <br />
                {t("headlinePrice")}
              </>
            )}
          </h1>
          <p className="mt-5 max-w-[500px] text-[18px] leading-[1.6] text-lms-dark-muted">
            {t(count === null ? "notOnSale" : "lead")}
          </p>
        </div>
        <div className="flex-[0_1_360px] rounded-[22px] bg-white p-[30px] text-ink max-[701px]:basis-full">
          {pass ? <YourPass pass={pass} /> : <GetPass facts={facts} />}
        </div>
      </section>

      {count !== null && inPass.length > 0 ? (
        <>
          <h2 className={H2}>{t("opens")}</h2>
          <ul className="mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-4">
            {inPass.map((course) => (
              <PassCourse key={course.code} course={course} />
            ))}
          </ul>
          {alone.length > 0 ? <SoldAlone courses={alone} /> : null}
        </>
      ) : null}

      <Comparison facts={facts} plan={data.plan} />
    </>
  );
}

function Price({ cents }: { cents: number }) {
  const t = useTranslations("Learn.pass");
  return (
    <p className="flex items-baseline gap-2">
      <span className="text-[56px] leading-none font-bold tracking-[-1.6px]">{price(cents)}</span>
      <span className="text-base text-lms-muted">{t("aMonth")}</span>
    </p>
  );
}

function PayLink({ children }: { children: string }) {
  if (!features.payments) return null;
  return (
    <Button
      asChild
      className={cn(WIDE, "mt-6 border-0 bg-lms-red shadow-none hover:bg-lms-red-deep")}
    >
      <Link href="/learn/pass/checkout">{children}</Link>
    </Button>
  );
}

function LibraryLink({ href, children }: { href: string; children: string }) {
  return (
    <Button
      asChild
      variant="outline"
      className={cn(WIDE, "mt-6 border-lms-control bg-white hover:border-lms-control")}
    >
      <Link href={href}>{children}</Link>
    </Button>
  );
}

function GetPass({ facts: { priceCents, ended } }: { facts: Facts }) {
  const t = useTranslations("Learn.pass");
  return (
    <>
      {ended ? <p className="mb-5 text-base leading-[1.5] font-bold">{t("ended")}</p> : null}
      {priceCents === null ? (
        <>
          <p className="text-base leading-[1.6]">{t("buyAlone")}</p>
          <LibraryLink href="/learn/library">{t("browse")}</LibraryLink>
        </>
      ) : (
        <>
          <Price cents={priceCents} />
          <PayLink>{t("get")}</PayLink>
          <p className="mt-3.5 text-sm leading-normal text-lms-muted">{t("stop")}</p>
        </>
      )}
    </>
  );
}

function YourPass({ pass }: { pass: LearningPass }) {
  const t = useTranslations("Learn.pass");
  const tHome = useTranslations("Learn.home");
  const date = useShortDate();
  const { status, graceUntil, currentPeriodEnd, renewalPriceCents } = pass;
  return (
    <>
      <h2 className="text-[26px] leading-[1.2] font-bold tracking-[-0.4px]">{t("yours")}</h2>
      <p className="mt-2.5 text-base leading-[1.6] text-lms-body">
        {tHome(`pass.${status}`, {
          date: date((status === "grace" && graceUntil) || currentPeriodEnd),
        })}
      </p>
      {/* The API gives a price only while this student can pay for the next month. */}
      {renewalPriceCents !== null ? (
        <div className="mt-5">
          <Price cents={renewalPriceCents} />
          <PayLink>{t("renew")}</PayLink>
        </div>
      ) : null}
      <LibraryLink href="/learn/library?access=open">{t("openToYou")}</LibraryLink>
      <p className="mt-3.5 text-sm leading-normal text-lms-muted">{t("payYourself")}</p>
    </>
  );
}

function PassCourse({ course }: { course: LibraryCourse }) {
  const t = useTranslations("Learn.pass");
  const tCourse = useTranslations("Learn.course");
  const length = useLength();
  return (
    <li
      className={cn(
        "relative flex min-h-[210px] flex-col justify-between gap-6 rounded-[20px] p-6 text-white",
        CATEGORY_BG[course.category],
      )}
    >
      <span className="text-[40px] leading-none font-bold tracking-[-1px]" lang="en">
        {course.category}
      </span>
      <div>
        <h3 className="text-[18px] leading-[1.3] font-bold tracking-normal">
          <Link
            href={`/learn/courses/${course.code}`}
            className="outline-none after:absolute after:inset-0 after:rounded-[20px] hover:underline focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-offset-2"
          >
            {course.title}
          </Link>
        </h3>
        <p className="mt-1.5 text-[15px]">
          {course.locked === "revoked"
            ? t("removed")
            : `${tCourse("lessons", { count: course.lessons })}, ${length(course.durationSeconds)}`}
        </p>
      </div>
    </li>
  );
}

function SoldAlone({ courses }: { courses: LibraryCourse[] }) {
  const t = useTranslations("Learn.pass");
  const locale = useLocale();
  const names = courses.map((c) => {
    const note =
      c.locked === "revoked"
        ? t("removed")
        : c.access.length > 0
          ? t("owned")
          : price(c.yourPriceCents);
    return `${c.title} (${note})`;
  });
  return (
    <p className="mt-[18px] text-base leading-[1.6] text-lms-body">
      {t("alone", {
        count: courses.length,
        courses: listOf(names, locale),
      })}
    </p>
  );
}

function Comparison({ facts, plan }: { facts: Facts; plan: PublicPlan | null }) {
  const t = useTranslations("Learn.pass.compare");
  const { count, priceCents, cheapest, period } = facts;
  const rows = ["get", "pay", "watch", "certificates"] as const;
  type Column = { key: string; name: string; pass?: boolean } & Record<
    (typeof rows)[number],
    ReactNode
  >;
  const columns: Column[] = [];
  if (cheapest)
    columns.push({
      key: "course",
      name: t("course.name"),
      get: t("course.get"),
      pay: t(
        cheapest.yourPriceCents < cheapest.priceCents &&
          cheapest.yourPriceCents !== cheapest.promotion?.priceCents
          ? "course.payMember"
          : "course.pay",
        { price: price(cheapest.yourPriceCents) },
      ),
      watch: period
        ? t(`course.watch.${period.unit}`, { count: period.count })
        : t("course.watch.varies"),
      certificates: t("keep"),
    });
  if (count !== null)
    columns.push({
      key: "pass",
      name: t("pass.name"),
      pass: true,
      get: t("pass.get", { count }),
      pay: priceCents === null ? t("monthly") : t("pay", { price: price(priceCents) }),
      watch: t("pass.watch"),
      certificates: t("keep"),
    });
  if (plan)
    columns.push({
      key: "membership",
      name: t("membership.name"),
      get: t("membership.get", { percent: plan.discountPercent }),
      pay: t("pay", { price: price(plan.priceCents) }),
      watch: t("membership.watch"),
      certificates: t("membership.certificates"),
    });
  if (columns.length < 2) return null;

  const cell = "border-b border-lms-line px-6 py-[18px] text-left align-middle";
  return (
    <section>
      <h2 id="compare" className={H2}>
        {t("title")}
      </h2>
      {/* It scrolls sideways on a phone, so the keyboard must be able to reach it. */}
      <div
        role="region"
        aria-labelledby="compare"
        tabIndex={0}
        className="mt-[18px] overflow-x-auto rounded-[20px] border border-lms-line bg-white outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0 text-[15px] [&_tbody_tr:last-child>*]:border-b-0">
          <thead>
            <tr>
              <td className={cell} />
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    cell,
                    "py-5 text-[17px] font-bold",
                    c.pass && "bg-lms-red-tint text-lms-red-deep",
                  )}
                >
                  {c.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <th scope="row" className={cn(cell, "font-semibold")}>
                  {t(`rows.${row}`)}
                </th>
                {columns.map((c) => (
                  <td key={c.key} className={cn(cell, c.pass && "bg-lms-red-tint")}>
                    {c[row]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PassSkeleton() {
  const t = useTranslations("Learn.pass");
  return (
    <div role="status" aria-label={t("loading")} className="animate-pulse">
      <div className="h-[350px] rounded-[28px] bg-lms-track max-[701px]:h-[520px]" />
      <div className="mt-14 h-8 w-full max-w-[260px] rounded-xl bg-lms-track" />
      <div className="mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(min(100%,270px),1fr))] gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[210px] rounded-[20px] bg-lms-track" />
        ))}
      </div>
    </div>
  );
}
