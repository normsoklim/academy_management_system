import { ArrowUpRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import type { Course } from "../../catalog/data";

// A closed batch cannot take new registrations (T4.5 checks the same on the API).
export function ClosedNotice({ course }: { course: Course }) {
  const t = useTranslations("Enroll.closed");

  return (
    <section className="container-site py-12 md:py-20">
      <div className="mx-auto max-w-[680px] rounded-[28px] border border-border bg-card p-6 shadow-[0_30px_60px_rgb(37_36_34/0.07)] sm:p-10">
        <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
        <h2 className="mt-3 text-subtitle">{t("title")}</h2>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {t("text", { course: course.title, code: course.code })}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <Link href={`/courses/${course.code}`}>
              {t("backToCourse")}
              <ArrowUpRightIcon data-icon="inline-end" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href="/courses">{t("browse")}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
