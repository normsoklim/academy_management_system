"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { groupHref } from "@/features/group-registration/api";
import { Link } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { groupsOpen } from "@/lib/features";
import { cn } from "@/lib/utils";

import type { Course } from "../data";
import { CoursePrice, feeText, PromoBadge, useLiveCourse, type LiveCourse } from "./CoursePrice";
import { overStatus } from "./LiveStatus";
import { PriceDetails } from "./PriceDetails";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";
const MAIN = cn(
  "flex items-center justify-center rounded-full bg-primary font-bold text-white hover:bg-brand-deep",
  FOCUS,
);

/** The batch as it is now, and the words on its button for this visitor. */
function useRegister(built: Course) {
  const t = useTranslations("CourseDetail");
  const { status: session } = useSession();
  const course = useLiveCourse<LiveCourse>(built);
  const signedIn = session === "signed-in";
  return {
    course,
    session,
    signedIn,
    open: course.status !== "closed" && !course.full,
    label:
      course.status === "waitlist"
        ? t("joinWaitlist")
        : signedIn
          ? t("registerSignedIn")
          : t("register"),
  };
}

/** The price on the card. Discounts and offers show only while the batch takes registrations. */
export function RegisterPrice({ course }: { course: Course }) {
  const { open } = useRegister(course);
  const big = "text-[32px] leading-none font-bold";
  if (!open) return <strong className={big}>{feeText(course.fee)}</strong>;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <CoursePrice course={course} className={big} badged />
        <PromoBadge code={course.code} />
      </div>
      <PriceDetails course={course} />
    </>
  );
}

/** Register or waitlist button for one batch; visitors also get a login link that returns here. */
export function RegisterActions({
  course: built,
  loginHref,
}: {
  course: Course;
  loginHref: string;
}) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const { course, session, signedIn, open, label } = useRegister(built);
  const over = overStatus(course);

  const small = cn(
    "flex min-h-11 items-center justify-center rounded-md text-center text-sm font-semibold underline underline-offset-4 hover:text-brand-deep",
    FOCUS,
  );
  if (!open) {
    return (
      <>
        <p className="mt-5 rounded-full bg-muted py-3.5 text-center text-sm font-bold text-muted-foreground">
          {over ? tc(`batchStatus.${over}`) : t(course.full ? "full" : "closed")}
        </p>
        <Link href="/contact" className={cn(small, "mt-2")}>
          {t("askDates")}
        </Link>
      </>
    );
  }
  return (
    <>
      <Link
        id="register-button"
        href={`/enroll?course=${course.code}`}
        className={cn(MAIN, "mt-5 h-[52px] text-base")}
      >
        {label}
      </Link>
      <div className="mt-2">
        {signedIn || session === "error" ? null : (
          <Link href={loginHref} className={small}>
            {t("login")}
          </Link>
        )}
        {groupsOpen && course.status !== "waitlist" ? (
          <Link href={groupHref(course.code)} className={small}>
            {t("group")}
          </Link>
        ) : null}
      </div>
    </>
  );
}

/**
 * Phones and tablets: the price and the button stay at the bottom of the screen while the button of
 * the card is out of sight. The last block of the page, so it never covers the footer.
 */
export function RegisterBar({ course: built }: { course: Course }) {
  const { course, open, label } = useRegister(built);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const button = document.getElementById("register-button");
    if (!button) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setShown(!entry.isIntersecting);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [open]);

  if (!open) return null;
  return (
    <div
      inert={!shown}
      className={cn(
        "sticky bottom-0 z-30 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(37,36,34,0.08)] transition-[translate,visibility] duration-200 lg:hidden",
        shown ? "" : "invisible translate-y-full",
      )}
    >
      <div className="container-site flex items-center justify-between gap-4 py-3">
        <div className="min-w-0">
          <CoursePrice course={course} className="text-xl font-bold" badged />
        </div>
        <Link href={`/enroll?course=${course.code}`} className={cn(MAIN, "h-12 px-6 text-[15px]")}>
          {label}
        </Link>
      </div>
    </div>
  );
}
