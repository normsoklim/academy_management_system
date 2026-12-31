"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRightIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { QuoteBreakdown } from "@/features/checkout/components/QuoteBreakdown";
import { useQuote } from "@/features/checkout/useQuote";
import { AgreementLine } from "@/features/policies/components/AgreementLine";
import { ApiError, getProfile, type StudentProfile } from "@/lib/api/client";
import { formatCents } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import { StaffAccountCard } from "../../account/components/AccountParts";
import { applyFieldErrors, Field } from "../../auth/components/FormParts";
import {
  CoursePrices,
  useCourseUpdates,
  withLive,
  type LiveCourse,
} from "../../catalog/components/CoursePrice";
import { courses } from "../../catalog/data";
import { getCourse } from "../../catalog/detail";
import { EnrollmentSkeleton } from "../../enrollment/components/EnrollmentSkeleton";
import { enrollableCourses } from "../../enrollment/offering";
import { registerGroup, type GroupResult } from "../api";
import { groupSchema, QUOTE_FROM, type GroupInput } from "../schema";
import { GroupConfirmation } from "./GroupConfirmation";

const SELECT =
  "h-[50px] w-full rounded-xl border border-border bg-[#faf9f7] px-4 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";
const EMPTY_PERSON = { name: "", email: "", phone: "", organization: "", position: "" };
const ENROLL_ERRORS = [
  "courseRequired",
  "nameRequired",
  "nameTooLong",
  "emailInvalid",
  "phoneRequired",
  "phoneInvalid",
  "organizationTooLong",
  "positionTooLong",
] as const;
type Failure =
  | "already_enrolled"
  | "course_full"
  | "registration_closed"
  | "course_not_found"
  | "rate_limited"
  | "generic";

/** How many attendee fieldsets a head count shows. */
const namedSeats = (count: number) =>
  Number.isInteger(count) && count >= 2 && count < QUOTE_FROM ? count : 0;

// The form keeps everyone typed so far; only the people on screen are validated and sent.
const validate = zodResolver(groupSchema);
const resolver: Resolver<GroupInput> = (values, context, options) =>
  validate(
    {
      ...values,
      attendees: Array.from({ length: namedSeats(values.attendeeCount) }, (_, i) => ({
        ...EMPTY_PERSON,
        ...values.attendees?.[i],
      })),
    },
    context,
    options,
  );

const takesGroups = (c: LiveCourse) => c.status !== "waitlist" && c.status !== "closed" && !c.full;

export function GroupFlow() {
  return (
    <CoursePrices path={features.trainerPortal ? "/courses" : null} allPages>
      <Flow />
    </CoursePrices>
  );
}

function Flow() {
  const params = useSearchParams();
  const { bfcacheId } = useRouter();
  const session = useSession();
  // undefined while a signed-in student's profile loads; null when there is none to load.
  const [profile, setProfile] = useState<StudentProfile | null | undefined>(undefined);
  const [round, setRound] = useState(0);
  const student = session.user?.role === "student";

  useEffect(() => {
    if (!student) return;
    let active = true;
    getProfile().then(
      ({ profile: p }) => active && setProfile(p),
      () => active && setProfile(null),
    );
    return () => {
      active = false;
    };
  }, [student]);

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

  const requested = params.get("course")?.trim() ?? "";
  return (
    <Form
      // A new visit starts a new form: Next would otherwise show the last confirmation again.
      key={`${bfcacheId}-${requested}-${session.user?.email ?? "guest"}-${round}`}
      requested={requested}
      organizer={{
        name: profile?.name || session.user?.name || "",
        email: profile?.email || session.user?.email || "",
        phone: profile?.phone ?? "",
        organization: profile?.organization ?? "",
      }}
      restarted={round > 0}
      onAnother={() => setRound(round + 1)}
    />
  );
}

function Form({
  requested,
  organizer,
  restarted,
  onAnother,
}: {
  requested: string;
  organizer: GroupInput["organizer"];
  restarted: boolean;
  onAnother: () => void;
}) {
  const t = useTranslations("GroupEnroll.form");
  const tGroupErrors = useTranslations("GroupEnroll.errors");
  const tErrors = useTranslations("Enroll.errors");
  const tFailure = useTranslations("GroupEnroll.failure");
  const locale = useLocale();
  const updates = useCourseUpdates();
  const live = courses.map((c) => withLive<LiveCourse>(c, updates));
  const open = enrollableCourses(live.filter(takesGroups));
  const preselected = open.some((c) => c.code === requested) ? requested : "";
  const [failure, setFailure] = useState<Failure | null>(null);
  const [details, setDetails] = useState({ emails: "", seats: 0 });
  // The link's course counts until the visitor chooses one: live seats may arrive after the page.
  const [fromLink, setFromLink] = useState(Boolean(requested));
  const [done, setDone] = useState<{ result: GroupResult; values: GroupInput } | null>(null);
  const {
    register,
    handleSubmit,
    control,
    setError,
    setFocus,
    clearErrors,
    trigger,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<GroupInput>({
    resolver,
    mode: "onTouched",
    defaultValues: { courseCode: preselected, organizer, attendeeCount: 2, attendees: [] },
  });
  const courseCode = useWatch({ control, name: "courseCode" });
  const count = useWatch({ control, name: "attendeeCount" });
  const course = live.find((c) => c.code === courseCode);
  // A batch that filled or closed after it was chosen.
  const blocked: Failure | null =
    course && !takesGroups(course) ? (course.full ? "course_full" : "registration_closed") : null;
  const linkFailure: Failure | null =
    fromLink && !courseCode && !preselected
      ? getCourse(requested)
        ? "registration_closed"
        : "course_not_found"
      : null;
  const shownFailure = blocked ?? failure ?? linkFailure;
  useEffect(() => {
    if (fromLink && !courseCode && preselected) setValue("courseCode", preselected);
  }, [fromLink, courseCode, preselected, setValue]);
  const large = count >= QUOTE_FROM;

  // "Register another group" removed the button that had focus.
  useEffect(() => {
    if (restarted) setFocus("courseCode");
  }, [restarted, setFocus]);

  // The button is disabled while sending, so focus would be lost: the message takes it.
  const alertRef = useRef<HTMLDivElement>(null);
  const [failures, setFailures] = useState(0);
  useEffect(() => {
    if (failures) alertRef.current?.focus();
  }, [failures]);

  // Correcting one of two equal emails also clears the error under the other.
  const recheckDuplicates = () => {
    const names = Array.from({ length: namedSeats(count) }, (_, i) => i)
      .filter((i) => errors.attendees?.[i]?.email?.message === "attendeeEmailDuplicate")
      .map((i) => `attendees.${i}.email` as const);
    if (names.length) void trigger(names);
  };

  const message = (key?: string) => {
    if (!key) return undefined;
    if (key === "attendeeCountInvalid" || key === "attendeeEmailDuplicate")
      return tGroupErrors(key);
    return tErrors(ENROLL_ERRORS.find((k) => k === key) ?? "invalid");
  };

  async function onSubmit(values: GroupInput) {
    setFailure(null);
    clearErrors();
    try {
      setDone({ result: await registerGroup({ ...values, locale }), values });
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      const {
        code,
        emails = [],
        seatsLeft = 0,
      } = ((e instanceof ApiError ? e.body : null) ?? {}) as {
        code?: string;
        emails?: string[];
        seatsLeft?: number;
      };
      setDetails({ emails: emails.join(", "), seats: seatsLeft });
      setFailure(
        code === "already_enrolled" ||
          code === "course_full" ||
          code === "registration_closed" ||
          code === "course_not_found"
          ? code
          : e instanceof ApiError && e.status === 429
            ? "rate_limited"
            : "generic",
      );
      setFailures((n) => n + 1);
    }
  }

  if (done) {
    return (
      <GroupConfirmation
        result={done.result}
        email={done.values.organizer.email}
        people={done.values.attendeeCount}
        course={getCourse(done.values.courseCode)}
        onAnother={onAnother}
      />
    );
  }

  const personFields = (
    prefix: "organizer" | `attendees.${number}`,
    error: Partial<Record<keyof GroupInput["attendees"][number], { message?: string }>> | undefined,
  ) => {
    const own = prefix === "organizer";
    const fields = [
      { key: "name", type: "text", auto: "name", required: true },
      { key: "email", type: "email", auto: "email", required: true },
      { key: "phone", type: "tel", auto: "tel", required: true },
      { key: "organization", type: "text", auto: "organization", required: false },
      { key: "position", type: "text", auto: "organization-title", required: false },
    ] as const;
    return (
      <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
        {fields.map(({ key, type, auto, required }) =>
          own && key === "position" ? null : (
            <Field
              key={key}
              {...register(`${prefix}.${key}` as `attendees.${number}.name`, {
                onChange: !own && key === "email" ? recheckDuplicates : undefined,
              })}
              id={`group-${prefix.replace(".", "-")}-${key}`}
              label={t(key)}
              type={type}
              // Attendees are other people: the browser must not fill in the organizer's details.
              autoComplete={own ? auto : "off"}
              required={required}
              error={message(error?.[key]?.message)}
              className="min-w-0"
            />
          ),
        )}
      </div>
    );
  };
  const courseError = message(errors.courseCode?.message);

  return (
    <div className="container-site grid items-start gap-8 pt-2 pb-20 md:pb-28 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        noValidate
        className="min-w-0 rounded-[28px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-9"
      >
        {shownFailure && (
          <div
            ref={alertRef}
            tabIndex={-1}
            role="alert"
            className="mb-5 rounded-xl border border-destructive bg-destructive/10 p-4 text-sm"
          >
            <p className="font-semibold break-words text-destructive">
              {tFailure(shownFailure, details)}
            </p>
          </div>
        )}

        <div className="grid gap-y-5">
          <div className="min-w-0">
            <label htmlFor="group-courseCode" className="mb-2 block text-sm font-semibold">
              {t("course")}
              <span aria-hidden="true" className="text-destructive">
                {" "}
                *
              </span>
            </label>
            <select
              {...register("courseCode", {
                onChange: () => {
                  setFailure(null);
                  setFromLink(false);
                },
              })}
              id="group-courseCode"
              aria-required="true"
              aria-invalid={courseError ? true : undefined}
              aria-describedby={courseError ? "group-courseCode-error" : undefined}
              className={SELECT}
            >
              <option value="">{t("coursePlaceholder")}</option>
              {/* The chosen batch stays listed even if it stops taking groups. */}
              {(course && blocked ? [...open, course] : open).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
            {courseError && (
              <p id="group-courseCode-error" className="mt-1.5 text-sm text-destructive">
                {courseError}
              </p>
            )}
            <p className="mt-1.5 text-xs text-muted-foreground">{t("courseHint")}</p>
          </div>
          <div>
            <Field
              {...register("attendeeCount", {
                valueAsNumber: true,
                onChange: () => setFailure(null),
              })}
              id="group-attendeeCount"
              label={t("count")}
              type="number"
              inputMode="numeric"
              min={2}
              max={999}
              required
              error={message(errors.attendeeCount?.message)}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">{t("countHint")}</p>
          </div>
        </div>

        <fieldset className="mt-8 min-w-0">
          <legend className="text-lg font-bold">{t("organizer")}</legend>
          <p className="mt-1 mb-4 text-sm leading-relaxed text-muted-foreground">
            {t("organizerHint")}
          </p>
          {personFields("organizer", errors.organizer)}
        </fieldset>

        <section className="mt-8" aria-labelledby="group-attendees-heading">
          <h2 id="group-attendees-heading" className="text-lg font-bold">
            {t("attendees")}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {t(large ? "largeHint" : "attendeesHint")}
          </p>
          {Array.from({ length: namedSeats(count) }, (_, i) => (
            <fieldset key={i} className="mt-5 min-w-0 border-t border-border pt-4">
              <legend className="pr-2 font-semibold">{t("attendee", { number: i + 1 })}</legend>
              {personFields(`attendees.${i}`, errors.attendees?.[i])}
            </fieldset>
          ))}
        </section>

        <AgreementLine kind="enroll" className="mt-6 -mb-3 text-center" />
        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || Boolean(blocked)}
          className="mt-6 h-[52px] w-full text-[15px]"
        >
          {t(isSubmitting ? "submitting" : large ? "submitQuote" : "submit")}
          {!isSubmitting && <ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />}
        </Button>
        <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
          {t("note")}
        </p>
      </form>
      <PricePanel courseCode={blocked ? "" : courseCode} count={count} />
    </div>
  );
}

function PricePanel({ courseCode, count }: { courseCode: string; count: number }) {
  const t = useTranslations("GroupEnroll.summary");
  const tQuote = useTranslations("Quote");
  const attendeeCount = namedSeats(count);
  const { quote, failed } = useQuote(
    courseCode && attendeeCount ? { kind: "group", courseCode, attendeeCount } : null,
  );
  const line = quote?.lines[0];

  return (
    <aside
      aria-label={t("label")}
      className="min-w-0 rounded-[22px] border border-border bg-card p-6 lg:sticky lg:top-28"
    >
      <h2 className="text-lg font-bold">{t("title")}</h2>
      <div role="status" className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {courseCode && count >= QUOTE_FROM ? (
          <p>{t("quote")}</p>
        ) : !courseCode || !attendeeCount ? (
          <p>{t("empty")}</p>
        ) : !quote ? (
          <p>{t(failed ? "unavailable" : "loading")}</p>
        ) : line ? (
          <p>
            {t("seats", { count: line.quantity, price: formatCents(line.unitPriceCents) })}
            <span className="sr-only">{`. ${tQuote("total")}: ${formatCents(quote.totalCents)}`}</span>
          </p>
        ) : null}
      </div>
      {quote && (
        <div className="mt-4">
          <QuoteBreakdown quote={quote} />
        </div>
      )}
    </aside>
  );
}
