import { useTranslations } from "next-intl";

// Placeholder while the session and the selected course are checked on the client.
export function EnrollmentSkeleton() {
  const t = useTranslations("Enroll");
  return (
    <div className="container-site pt-8 pb-20">
      <div
        role="status"
        aria-label={t("loading")}
        className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]"
      >
        <div className="animate-pulse rounded-[28px] border border-border bg-card p-6 sm:p-9">
          <div className="h-6 w-44 rounded bg-muted" />
          <div className="mt-6 h-[50px] w-full rounded-xl bg-muted" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-[50px] rounded-xl bg-muted" />
            ))}
          </div>
          <div className="mt-6 h-[52px] w-full rounded-full bg-muted" />
        </div>
        <div className="animate-pulse overflow-hidden rounded-[22px] border border-border bg-card">
          <div className="h-28 bg-muted" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-3/4 rounded bg-muted" />
            <div className="h-4 w-1/2 rounded bg-muted" />
            <div className="h-24 rounded-xl bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}
