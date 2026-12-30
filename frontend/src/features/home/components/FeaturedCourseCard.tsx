"use client";

import { ArrowUpRightIcon, CalendarDaysIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { Link } from "@/i18n/navigation";
import { getFeaturedCourses, type FeaturedCourse } from "@/lib/api/client";

type LoadState =
  | { key: string; status: "error" }
  | { key: string; status: "ready"; course: FeaturedCourse | null };

// T2.4b: the hero featured course comes from GET /api/courses.
export function FeaturedCourseCard() {
  const t = useTranslations("Home.hero");
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = String(attempt);
  const state = loaded?.key === requestKey ? loaded : null;

  useEffect(() => {
    let active = true;
    getFeaturedCourses().then(
      ({ courses }) => {
        if (active) setLoaded({ key: requestKey, status: "ready", course: courses[0] ?? null });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  if (!state) {
    return (
      <div
        role="status"
        aria-label={t("featuredLoading")}
        className="absolute right-4 bottom-0 left-4 flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] sm:right-6 sm:-left-6 sm:p-5"
      >
        <span className="size-10 shrink-0 animate-pulse rounded-xl bg-secondary" />
        <span className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="h-2.5 w-24 animate-pulse rounded-full bg-secondary" />
          <span className="h-4 w-3/4 animate-pulse rounded-full bg-secondary" />
        </span>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="absolute right-4 bottom-0 left-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-4 text-sm shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] sm:right-6 sm:-left-6 sm:p-5">
        <span className="min-w-0 flex-1 font-semibold">{t("featuredUnavailable")}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
          {t("featuredRetry")}
        </Button>
      </div>
    );
  }

  if (!state.course) {
    return (
      <Link
        href="/courses"
        className="group absolute right-4 bottom-0 left-4 flex items-center justify-between gap-4 rounded-2xl border border-border/60 bg-card p-4 font-bold shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:right-6 sm:-left-6 sm:p-5"
      >
        <span>{t("featuredEmpty")}</span>
        <ArrowUpRightIcon
          className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          aria-hidden="true"
        />
      </Link>
    );
  }

  const course = state.course;
  return (
    <Link
      href={`/courses/${course.code}`}
      className="group absolute right-4 bottom-0 left-4 flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] transition-shadow hover:shadow-[0_24px_48px_-18px_rgb(37_36_34/0.45)] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none sm:right-6 sm:-left-6 sm:p-5"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
        <CalendarDaysIcon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
          {t("featuredEyebrow")}
        </span>
        <span className="line-clamp-2 block font-bold">{course.title}</span>
      </span>
      <ArrowUpRightIcon
        className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
