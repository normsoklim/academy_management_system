"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRightIcon, CheckCircle2Icon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type UseFormRegisterReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { useQuote } from "@/features/checkout/useQuote";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { groupHref } from "@/features/group-registration/api";
import { Link } from "@/i18n/navigation";
import {
  ApiError,
  enroll,
  getProfile,
  type EnrollmentResult,
  type StudentProfile,
} from "@/lib/api/client";
import { formatCents, type Quote } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features, groupsOpen } from "@/lib/features";
import { cn } from "@/lib/utils";

import {
  CoursePrices,
  useCourseUpdates,
  withLive,
  type LiveCourse,
} from "../../catalog/components/CoursePrice";
import { courses } from "../../catalog/data";
import { getCourse } from "../../catalog/detail";
import { StaffAccountCard } from "../../account/components/AccountParts";
import { applyFieldErrors } from "../../auth/components/FormParts";
import { enrollableCourses, loginToEnrollHref } from "../offering";
import { enrollmentSchema, type EnrollmentInput } from "../schema";
import { ClosedNotice } from "./ClosedNotice";
import { EnrollmentConfirmation } from "./EnrollmentConfirmation";
import { EnrollmentSkeleton } from "./EnrollmentSkeleton";
import { OfferingSummary } from "./EnrollmentSummary";

const FIELD =
  "h-[50px] w-full rounded-xl border border-border bg-[#faf9f7] px-4 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";
const LINK =
  "rounded font-bold text-brand-deep hover:underline focus-visible:ring-3 focus-visible:ring-ring outline-none";
const ERROR_KEYS = [
  "courseRequired",
  "nameRequired",
  "nameTooLong",
  "emailInvalid",
  "phoneRequired",
  "phoneInvalid",
  "organizationTooLong",
  "positionTooLong",
  "invalid",
] as const;
type ErrorKey = (typeof ERROR_KEYS)[number];
type Failure =
  | "payment_pending"
  | "already_enrolled"
  | "course_full"
  | "registration_closed"
  | "course_not_found"
  | "free_course_unavailable";

function failureOf(e: unknown): Failure | null {
  if (!(e instanceof ApiError)) return null;
  const code = (e.body as { code?: string } | null)?.code;
  if (
    code === "payment_pending" ||
    code === "already_enrolled" ||
    code === "course_full" ||
    code === "registration_closed" ||
    code === "course_not_found" ||
    code === "free_course_unavailable"
  )
    return code;
  return null;
}

export function EnrollmentFlow() {
  return (
    <CoursePrices path={features.trainerPortal ? "/courses" : null} allPages>
      <Flow />
    </CoursePrices>
  );
}

function Flow() {
  const params = useSearchParams();
  const { bfcacheId } = useRouter();
  const locale = useLocale();
  const session = useSession();
  // undefined while a signed-in student's profile loads; null when there is none to load.
  const [profile, setProfile] = useState<StudentProfile | null | undefined>(undefined);

  const requested = params.get("course")?.trim() ?? "";
  const built = requested ? getCourse(requested) : undefined;
  const updates = useCourseUpdates();
  const initial = built && withLive<LiveCourse>(built, updates);
  const closed = initial?.status === "closed" ? initial : undefined;
  const student = session.user?.role === "student";

  useEffect(() => {
    if (!student || closed) return;
    let active = true;
    getProfile().then(
      ({ profile: p }) => {
        if (active) setProfile(p);
      },
      () => {
        if (active) setProfile(null);
      },
    );
    return () => {
      active = false;
    };
  }, [student, closed]);

  if (closed) return <ClosedNotice course={closed} />;
  if (session.status === "loading" || (student && profile === undefined)) {
    return <EnrollmentSkeleton />;
  }

  if (session.user && !student) {
    return (
      <div className="container-site pt-2 pb-20 md:pb-28">
        <StaffAccountCard />
      </div>
    );
  }

  const signedIn = session.user;
  const defaults = {
    courseCode: initial && initial.status !== "closed" ? initial.code : "",
    name: profile?.name || signedIn?.name || "",
    email: profile?.email || signedIn?.email || "",
    phone: profile?.phone ?? "",
    organization: profile?.organization ?? "",
    position: profile?.position ?? "",
  };
  return (
    <EnrollForm
      // A new visit starts a new form: Next would otherwise show the last confirmation again.
      key={`${bfcacheId}-${requested}-${signedIn?.email ?? "guest"}`}
      defaults={defaults}
      signedInEmail={signedIn?.email ?? null}
      sessionUnknown={session.status === "error"}
      locale={locale}
      initialFailure={requested && !initial ? "course_not_found" : null}
    />
  );
}

function EnrollForm({
  defaults,
  signedInEmail,
  sessionUnknown,
  locale,
  initialFailure,
}: {
  defaults: EnrollmentInput;
  signedInEmail: string | null;
  /** The API failed, so we cannot tell whether to offer a login. */
  sessionUnknown: boolean;
  locale: string;
  /** Set when the link names a course that does not exist or is no longer published. */
  initialFailure: Failure | null;
}) {
  const tForm = useTranslations("Enroll.form");
  const tErrors = useTranslations("Enroll.errors");
  const tFailure = useTranslations("Enroll.failure");
  const tFree = useTranslations("Enroll.free");
  const tEnroll = useTranslations("Enroll");
  const tQuote = useTranslations("Quote");
  const format = useFormatter();
  const [failure, setFailure] = useState<Failure | "generic" | null>(initialFailure);
  const [result, setResult] = useState<
    (EnrollmentResult & { courseCode: string; email: string }) | null
  >(null);
  const tc = useTranslations("Catalog");
  const updates = useCourseUpdates();
  const options = useMemo(
    () => enrollableCourses(courses.map((c) => withLive<LiveCourse>(c, updates))),
    [updates],
  );
  const {
    register,
    handleSubmit,
    control,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<EnrollmentInput>({
    resolver: zodResolver(enrollmentSchema),
    mode: "onTouched",
    defaultValues: defaults,
  });
  const courseCode = useWatch({ control, name: "courseCode" });
  const built = courseCode ? getCourse(courseCode) : undefined;
  const course = built && withLive<LiveCourse>(built, updates);

  const waitlist = course?.status === "waitlist" && !course.full;
  // A batch that filled or closed since the page was built: say so before anything is sent.
  const blocked = course?.full
    ? "course_full"
    : course?.batchStatus && course.status === "closed"
      ? "registration_closed"
      : null;
  const shownFailure = blocked ?? failure;
  // Buy 1 Get 1: the API says which courses may be picked and whether the pick counts.
  const [freeChoice, setFreeChoice] = useState("");
  const { quote } = useQuote(
    groupsOpen && course && !waitlist && !blocked && course.fee !== 0
      ? { kind: "enrollment", courseCode, freeCourseCode: freeChoice || undefined }
      : null,
  );
  // The last answer for this course, so the picker stays while the next one loads.
  const [last, setLast] = useState<{ code: string; quote: Quote } | null>(null);
  if (quote && last?.quote !== quote) setLast({ code: courseCode, quote });
  const freeCourses =
    last && last.code === courseCode && !waitlist && !blocked ? last.quote.freeCourses : [];
  const freeCourseCode = freeCourses.some((c) => c.code === freeChoice) ? freeChoice : "";
  const freeNotUsed =
    freeCourseCode &&
    quote?.discounts.some(
      (d) => d.source === "buy_one_get_one" && !d.applied && d.reason === "lower_than_applied",
    );
  // The state in words, so the choice does not have to be opened to learn it.
  const optionState = (c: LiveCourse) =>
    !c.batchStatus
      ? ""
      : c.full
        ? ` (${tc("status.full")})`
        : c.status === "waitlist"
          ? ` (${tc("status.waitlist")})`
          : c.status === "few" && c.seatsLeft
            ? ` (${tc("status.fewLeft", { count: c.seatsLeft })})`
            : "";

  const fieldError = (name: keyof EnrollmentInput) => {
    const key = errors[name]?.message;
    if (!key) return undefined;
    return tErrors((ERROR_KEYS as readonly string[]).includes(key) ? (key as ErrorKey) : "invalid");
  };

  async function onSubmit(values: EnrollmentInput) {
    setFailure(null);
    clearErrors();
    try {
      const response = await enroll({
        ...values,
        locale,
        ...(freeCourseCode && { freeCourseCode }),
      });
      setResult({ ...response, courseCode: values.courseCode, email: values.email });
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      const known = failureOf(e);
      // Dropping the pick also asks for a fresh list.
      if (known === "free_course_unavailable") setFreeChoice("");
      if (known) setFailure(known);
      else setFailure("generic");
    }
  }

  if (result) {
    return (
      <EnrollmentConfirmation
        course={options.find((c) => c.code === result.courseCode) ?? getCourse(result.courseCode)}
        result={result}
        email={result.email}
        signedIn={Boolean(signedInEmail)}
      />
    );
  }

  const inputA11y = (name: keyof EnrollmentInput) => {
    const error = fieldError(name);
    return {
      id: `enroll-${name}`,
      "aria-invalid": error ? (true as const) : undefined,
      "aria-describedby": error ? `enroll-${name}-error` : undefined,
      className: FIELD,
    };
  };
  const errorLine = (name: keyof EnrollmentInput) => {
    const error = fieldError(name);
    return error ? (
      <p id={`enroll-${name}-error`} className="mt-1.5 text-sm text-destructive">
        {error}
      </p>
    ) : null;
  };
  const textField = (
    name: Exclude<keyof EnrollmentInput, "courseCode">,
    label: string,
    opts: {
      type?: string;
      autoComplete?: string;
      required?: boolean;
      placeholder?: string;
      className?: string;
    },
    reg: UseFormRegisterReturn,
  ) => (
    <div className={cn("min-w-0", opts.className)}>
      <label htmlFor={`enroll-${name}`} className="mb-2 block text-sm font-semibold">
        {label}
        {opts.required && (
          <span aria-hidden="true" className="text-destructive">
            {" "}
            *
          </span>
        )}
      </label>
      <input
        {...reg}
        {...inputA11y(name)}
        type={opts.type ?? "text"}
        autoComplete={opts.autoComplete}
        placeholder={opts.placeholder}
        aria-required={opts.required || undefined}
      />
      {errorLine(name)}
    </div>
  );

  const selectedLabel = course ? `${course.code} · ${course.title}` : tForm("coursePlaceholder");

  return (
    <div className="container-site grid items-start gap-8 pt-2 pb-20 md:pb-28 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        noValidate
        className="min-w-0 rounded-[28px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-9"
      >
        <h2 className="text-2xl font-bold">{tForm("title")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tForm("lead")}</p>

        {signedInEmail ? (
          <p className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-cream px-4 py-3 text-sm leading-relaxed">
            <CheckCircle2Icon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-status-open"
            />
            <span>{tForm("signedIn", { email: signedInEmail })}</span>
          </p>
        ) : sessionUnknown ? null : (
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {tForm("guestNote")}{" "}
            <Link
              href={
                courseCode
                  ? loginToEnrollHref(courseCode, locale)
                  : loginToEnrollHref(undefined, locale)
              }
              className={LINK}
            >
              {tForm("guestLogin")}
            </Link>
          </p>
        )}

        {shownFailure && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-destructive bg-destructive/10 p-4 text-sm"
          >
            {shownFailure === "generic" ? (
              <>
                <p className="font-semibold text-destructive">{tFailure("genericTitle")}</p>
                <p className="mt-0.5">{tFailure("genericText")}</p>
              </>
            ) : (
              <p className="font-semibold text-destructive">{tFailure(shownFailure)}</p>
            )}
          </div>
        )}

        <div className="mt-6 grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <div className="min-w-0 sm:col-span-2">
            <label htmlFor="enroll-courseCode" className="mb-2 block text-sm font-semibold">
              {tForm("course")}
              <span aria-hidden="true" className="text-destructive">
                {" "}
                *
              </span>
            </label>
            <select
              {...register("courseCode", {
                onChange: () => {
                  setFailure(null);
                  setFreeChoice("");
                },
              })}
              {...inputA11y("courseCode")}
              aria-required="true"
              className={cn(FIELD, "bg-[#faf9f7]")}
            >
              <option value="">{tForm("coursePlaceholder")}</option>
              {options.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.title}
                  {optionState(c)}
                </option>
              ))}
            </select>
            {errorLine("courseCode")}
            <p className="mt-1.5 text-xs text-muted-foreground">{tForm("courseHint")}</p>
            {groupsOpen ? (
              <p className="mt-1.5 text-sm">
                <Link href={groupHref(waitlist || blocked ? "" : courseCode)} className={LINK}>
                  {tEnroll("groupLink")}
                </Link>
              </p>
            ) : null}
          </div>

          {freeCourses.length > 0 ? (
            <div className="min-w-0 sm:col-span-2">
              <label htmlFor="enroll-freeCourse" className="mb-2 block text-sm font-semibold">
                {tFree("label")}
              </label>
              <select
                id="enroll-freeCourse"
                value={freeCourseCode}
                onChange={(e) => {
                  setFailure(null);
                  setFreeChoice(e.target.value);
                }}
                aria-describedby="enroll-freeCourse-hint"
                className={FIELD}
              >
                <option value="">{tFree("none")}</option>
                {freeCourses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {tFree("option", {
                      title: c.title,
                      date: format.dateTime(new Date(c.startsAt), {
                        dateStyle: "medium",
                        timeZone: "Asia/Phnom_Penh",
                      }),
                      price: formatCents(c.priceCents),
                    })}
                  </option>
                ))}
              </select>
              <p id="enroll-freeCourse-hint" className="mt-1.5 text-xs text-muted-foreground">
                {tFree("hint")}
              </p>
              <p role="status" className="mt-1.5 text-sm font-semibold">
                {freeNotUsed ? tFree("notUsed") : null}
                {quote ? (
                  <span className="sr-only">{` ${tQuote("total")}: ${formatCents(quote.totalCents)}`}</span>
                ) : null}
              </p>
            </div>
          ) : null}

          {textField(
            "name",
            tForm("name"),
            { autoComplete: "name", required: true, placeholder: tForm("namePlaceholder") },
            register("name"),
          )}
          {textField(
            "email",
            tForm("email"),
            {
              type: "email",
              autoComplete: "email",
              required: true,
              placeholder: tForm("emailPlaceholder"),
            },
            register("email"),
          )}
          {textField(
            "phone",
            tForm("phone"),
            {
              type: "tel",
              autoComplete: "tel",
              required: true,
              placeholder: tForm("phonePlaceholder"),
            },
            register("phone"),
          )}
          {textField(
            "organization",
            tForm("organization"),
            { autoComplete: "organization", placeholder: tForm("organizationPlaceholder") },
            register("organization"),
          )}
          {textField(
            "position",
            tForm("position"),
            {
              autoComplete: "organization-title",
              placeholder: tForm("positionPlaceholder"),
              className: "sm:col-span-2",
            },
            register("position"),
          )}
        </div>

        <AgreementLine kind="enroll" className="mt-6 -mb-3 text-center" />
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || Boolean(blocked)}
          className="mt-6 h-[52px] w-full text-[15px]"
        >
          {waitlist
            ? tForm(isSubmitting ? "submittingWaitlist" : "submitWaitlist")
            : tForm(isSubmitting ? "submitting" : "submit")}
          {!isSubmitting && <ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />}
        </Button>
        <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
          {tForm(features.payments && course?.fee !== 0 && !waitlist ? "notePay" : "note")}
        </p>
        <p className="sr-only" aria-live="polite">
          {selectedLabel}
        </p>
      </form>
      <OfferingSummary course={course} quote={quote} />
    </div>
  );
}
