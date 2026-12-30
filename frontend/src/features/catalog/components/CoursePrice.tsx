"use client";

import { useFormatter, useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { getCourseUpdates } from "@/lib/api/client";
import { formatCents, type BatchStatus, type CourseUpdate } from "@/lib/api/phase2";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import type { Course } from "../data";

export type Updates = Partial<Record<string, CourseUpdate>>;
const UpdatesContext = createContext<Updates>({});
/** The whole catalog as the API offers it now; null until every page has loaded. */
const OfferedContext = createContext<Updates | null>(null);

// Batches first, so a course's own answer wins over its entry in another course's list.
const byCode = (courses: CourseUpdate[]) =>
  Object.fromEntries(
    [...courses.flatMap((c) => c.batches ?? []), ...courses].map((c) => [c.code, c]),
  ) as Updates;

/** The prices and seats the API gives this visitor now, by course code. */
export async function loadUpdates(path: string, allPages: boolean): Promise<Updates> {
  const first = await getCourseUpdates(path);
  const rest = await Promise.all(
    Array.from({ length: allPages ? first.totalPages - 1 : 0 }, (_, i) =>
      getCourseUpdates(`${path}?page=${i + 2}`),
    ),
  );
  return byCode([first, ...rest].flatMap((page) => page.courses));
}

/**
 * Loads this visitor's prices and the live seats for everything inside.
 * `path` is GET /courses or /courses/:code; `allPages` reads the whole unfiltered catalog.
 */
export function CoursePrices({
  path,
  allPages = false,
  children,
}: {
  path: string | null;
  allPages?: boolean;
  children: ReactNode;
}) {
  const { status } = useSession();
  const [updates, setUpdates] = useState<Updates>({});
  const [offered, setOffered] = useState<Updates | null>(null);

  useEffect(() => {
    const wanted =
      features.membership || features.promotions || features.trainerPortal || features.lms;
    // Wait for the session: it renews an expired sign-in, and without it a member looks like a guest.
    if (!wanted || !path || status === "loading") return;
    let active = true;
    loadUpdates(path, allPages).then(
      (list) => {
        if (!active) return;
        setUpdates((old) => ({ ...old, ...list }));
        if (allPages) setOffered(list);
      },
      () => undefined, // What the page was built with stays; the API checks again at checkout.
    );
    return () => {
      active = false;
    };
  }, [path, allPages, status]);

  return (
    <UpdatesContext value={updates}>
      <OfferedContext value={offered}>{children}</OfferedContext>
    </UpdatesContext>
  );
}

/**
 * A list item of an online course, gone once the API no longer offers it (unpublished, D59).
 * It stays while loading and after an error. Needs `CoursePrices` with `allPages`.
 */
export function OfferedItem({ code, children }: { code: string; children: ReactNode }) {
  const offered = useContext(OfferedContext);
  return offered && !offered[code] ? null : <li>{children}</li>;
}

export const useCourseUpdates = () => useContext(UpdatesContext);

export type LiveCourse = Course & {
  batchStatus?: BatchStatus;
  /** Filled up since the page was built: no waitlist was offered for this batch. */
  full?: boolean;
};

/** The course with the seats and state the API gives now. Safe to apply twice. */
export function withLive<T extends Pick<LiveCourse, "code" | "status" | "batchStatus" | "full">>(
  course: T,
  updates: Updates,
): T {
  const now = updates[course.code];
  if (!features.trainerPortal || course.batchStatus || !now?.batchStatus) return course;
  const { status, seatsLeft, deadline, batchStatus } = now;
  const full = batchStatus === "full" && course.status !== "waitlist";
  return { ...course, status, seatsLeft, deadline, batchStatus, full };
}

export function useLiveCourse<T extends Parameters<typeof withLive>[0]>(course: T): T {
  return withLive(course, useCourseUpdates());
}

// P2.2-09: the price the API gives this visitor, with the normal one crossed out when it is lower.
export function CoursePrice({
  course,
  className,
  badged = false,
}: {
  course: { code: string; fee: number };
  className: string;
  /** A PromoBadge is shown beside this price, so the promotion is not named twice. */
  badged?: boolean;
}) {
  const t = useTranslations("Catalog.price");
  const price = useCourseUpdates()[course.code];
  // Seats alone can bring an entry here, so prices need one of their own flags.
  if (!(features.membership || features.promotions) || price?.priceCents === undefined)
    return <strong className={className}>${course.fee}</strong>;

  const { priceCents, memberPriceCents = null, yourPriceCents = priceCents, promotion } = price;
  const promoPrice = promotion?.priceCents === yourPriceCents;
  if (yourPriceCents < priceCents && (features.membership || promoPrice)) {
    return (
      <span className="block">
        <strong className={className}>{formatCents(yourPriceCents)}</strong>{" "}
        <s className="text-sm text-muted-foreground">
          <span className="sr-only">{t("normal")} </span>
          {formatCents(priceCents)}
        </s>
        {promoPrice && badged && features.promotions ? null : (
          <span className="block text-xs font-semibold text-status-open">
            {promoPrice ? promotion?.name : t("member")}
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="block">
      <strong className={className}>${course.fee}</strong>
      {features.membership && memberPriceCents !== null && memberPriceCents < priceCents ? (
        <span className="block text-xs text-muted-foreground">
          {t("memberHint", { price: formatCents(memberPriceCents) })}
        </span>
      ) : null}
    </span>
  );
}

// P2.4-10: the running promotion the API reports for this course.
export function PromoBadge({ code, className }: { code: string; className?: string }) {
  const t = useTranslations("Catalog.promo");
  const format = useFormatter();
  const promotion = useCourseUpdates()[code]?.promotion;
  if (!features.promotions || !promotion || promotion.type === "member") return null;
  const date = format.dateTime(new Date(promotion.endsAt), {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Phnom_Penh",
  });
  return (
    <span
      className={cn(
        "inline-block rounded-full bg-cream px-2.5 py-1 text-[11px] font-bold text-brand-deep",
        className,
      )}
    >
      {t(promotion.type, { date })}
    </span>
  );
}
