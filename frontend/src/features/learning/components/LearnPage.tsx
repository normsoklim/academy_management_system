"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";

import {
  AccountError,
  SignedOutCard,
  StaffAccountCard,
} from "@/features/account/components/AccountParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";

/** The course is closed to this student. A 403 without the code is a staff account. */
export const isNoAccess = (e: unknown) =>
  e instanceof ApiError &&
  e.status === 403 &&
  (e.body as { code?: string } | null)?.code === "no_access";

/**
 * Loads a student's page and shows its loading, error, signed-out and staff states. `load` must be
 * the same function on every render, or it asks again.
 */
export function LearnPage<T>({
  title,
  load,
  skeleton,
  missing,
  denied,
  children,
}: {
  title: string;
  load: () => Promise<T>;
  skeleton: ReactNode;
  /** Shown when the API answers 404. */
  missing?: { title: string; text: string };
  /** Shown when the API answers 403 `no_access`. */
  denied?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  const t = useTranslations("Learn.page");
  const { status, user } = useSession();
  const student = status === "signed-in" && user.role === "student";
  const [answer, setAnswer] = useState<{
    load: () => Promise<T>;
    data?: T;
    notFound?: boolean;
    denied?: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!student) return;
    let active = true;
    load().then(
      (data) => active && setAnswer({ load, data }),
      (e: unknown) => {
        if (active && errorStatus(e) !== 401)
          setAnswer({ load, notFound: errorStatus(e) === 404, denied: isNoAccess(e) });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt, load, student]);

  const current = answer?.load === load ? answer : null;
  if (status === "loading" || (student && !current)) return skeleton;
  if (student && current?.data !== undefined) return children(current.data);
  if (student && current?.denied && denied) return denied;
  if (student && current?.notFound && missing)
    return (
      <>
        <h1 className="text-[40px] leading-[1.1] font-bold tracking-[-1px]">{missing.title}</h1>
        <p className="mt-3 text-base leading-[1.6] text-lms-body">{missing.text}</p>
      </>
    );
  return (
    <>
      <h1 className="text-[40px] leading-[1.1] font-bold tracking-[-1px]">{title}</h1>
      <div className="mt-6">
        {status === "signed-out" ? (
          <SignedOutCard />
        ) : status === "signed-in" && !student ? (
          <StaffAccountCard />
        ) : (
          <AccountError
            title={t("errorTitle")}
            text={t("errorText")}
            onRetry={() => {
              if (status === "error") return window.location.reload();
              setAnswer(null);
              setAttempt((n) => n + 1);
            }}
          />
        )}
      </div>
    </>
  );
}
