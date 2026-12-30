import { ArrowUpRightIcon, CalendarDaysIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { useMemberHome } from "./MemberHome";
import { MemberPrice } from "./MemberPrice";

const CARD =
  "absolute right-4 bottom-0 left-4 flex items-center gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-[0_20px_40px_-20px_rgb(37_36_34/0.35)] sm:right-6 sm:-left-6 sm:p-5";
const LINK =
  "group transition-shadow hover:shadow-[0_24px_48px_-18px_rgb(37_36_34/0.45)] focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none";

export function RecommendedCard() {
  const t = useTranslations("Home.hero");
  const tm = useTranslations("MemberHome.hero");
  const { picks, retry } = useMemberHome();

  if (picks.status === "loading") {
    return (
      <div role="status" aria-label={t("featuredLoading")} className={CARD}>
        <span className="size-10 shrink-0 animate-pulse rounded-xl bg-secondary" />
        <span className="flex min-w-0 flex-1 flex-col gap-3">
          <span className="h-2.5 w-40 max-w-full animate-pulse rounded-full bg-secondary" />
          <span className="h-4 w-3/4 animate-pulse rounded-full bg-secondary" />
          <span className="h-5 w-1/2 animate-pulse rounded-full bg-secondary" />
        </span>
      </div>
    );
  }
  if (picks.status === "error") {
    return (
      <div role="alert" className={cn(CARD, "flex-wrap justify-between text-sm")}>
        <span className="min-w-0 flex-1 font-semibold">{t("featuredUnavailable")}</span>
        <Button type="button" variant="outline" size="sm" onClick={retry}>
          {t("featuredRetry")}
        </Button>
      </div>
    );
  }

  const course = picks.data.courses[0];
  return (
    <Link href={course ? `/courses/${course.code}` : "/courses"} className={cn(CARD, LINK)}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
        <CalendarDaysIcon className="size-5" aria-hidden="true" />
      </span>
      {course ? (
        <span className="min-w-0 flex-1">
          <span className="block text-[0.65rem] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            {tm("featuredEyebrow", { code: course.code })}
          </span>
          <span className="line-clamp-2 block font-bold">{course.title}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-2">
            <MemberPrice
              price={picks.data.updates[course.code]}
              className="text-lg"
              pillClassName="py-0.5"
            />
          </span>
        </span>
      ) : (
        <span className="flex-1 font-bold">{t("featuredEmpty")}</span>
      )}
      <ArrowUpRightIcon
        className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        aria-hidden="true"
      />
    </Link>
  );
}
