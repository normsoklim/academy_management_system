"use client";

import { useTranslations } from "next-intl";

import { groupHref } from "@/features/group-registration/api";
import { Link } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { groupsOpen } from "@/lib/features";
import { cn } from "@/lib/utils";

import type { Course } from "../data";
import { useLiveCourse, type LiveCourse } from "./CoursePrice";
import { overStatus } from "./LiveStatus";

const FOCUS =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";

/** Register or waitlist button for one batch; visitors also get a login link that returns here. */
export function RegisterActions({
  code,
  status: builtStatus,
  loginHref,
}: {
  code: string;
  status: Course["status"];
  loginHref: string;
}) {
  const t = useTranslations("CourseDetail");
  const tc = useTranslations("Catalog");
  const session = useSession().status;
  const signedIn = session === "signed-in";
  const course: Pick<LiveCourse, "code" | "status" | "batchStatus" | "full"> = useLiveCourse({
    code,
    status: builtStatus,
  });
  const { status, full } = course;
  const over = overStatus(course);

  if (status === "closed" || full) {
    return (
      <p className="mt-5 rounded-full bg-muted py-3.5 text-center text-sm font-bold text-muted-foreground">
        {over ? tc(`batchStatus.${over}`) : t(full ? "full" : "closed")}
      </p>
    );
  }
  return (
    <>
      <Link
        href={`/enroll?course=${code}`}
        className={cn(
          "mt-5 flex h-[50px] items-center justify-center rounded-full bg-primary text-[15px] font-bold text-white hover:bg-brand-deep",
          FOCUS,
        )}
      >
        {status === "waitlist"
          ? t("joinWaitlist")
          : signedIn
            ? t("registerSignedIn")
            : t("register")}
      </Link>
      {signedIn || session === "error" ? null : (
        <Link
          href={loginHref}
          className={cn(
            "mt-2.5 flex h-[46px] items-center justify-center rounded-full border border-foreground/15 text-sm font-semibold hover:bg-secondary",
            FOCUS,
          )}
        >
          {t("login")}
        </Link>
      )}
      {groupsOpen && status !== "waitlist" ? (
        <Link
          href={groupHref(code)}
          className={cn(
            "mt-3 block rounded text-center text-sm font-semibold underline hover:text-brand-deep",
            FOCUS,
          )}
        >
          {t("group")}
        </Link>
      ) : null}
    </>
  );
}
