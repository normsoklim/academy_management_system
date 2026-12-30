"use client";

import { AlertTriangleIcon, ArrowRightIcon, RefreshCwIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { CATEGORY_STYLE } from "@/features/catalog/components/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import { Link } from "@/i18n/navigation";
import { getPublicTrainers, trainerName, type PublicTrainer } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type LoadState =
  { key: string; status: "error" } | { key: string; status: "ready"; trainers: PublicTrainer[] };

const MAX_TRAINERS = 4;

// T2.4b: trainer highlights from GET /api/trainers, with loading, empty and error states.
export function TrainerHighlightsSection() {
  const t = useTranslations("Home.trainerHighlights");
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requestKey = String(attempt);
  const state = loaded?.key === requestKey ? loaded : null;

  useEffect(() => {
    let active = true;
    getPublicTrainers().then(
      ({ trainers }) => {
        if (active)
          setLoaded({
            key: requestKey,
            status: "ready",
            trainers: trainers.slice(0, MAX_TRAINERS),
          });
      },
      (e) => {
        if (active && errorStatus(e) !== 401) setLoaded({ key: requestKey, status: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [requestKey]);

  return (
    <section className="bg-charcoal py-20 text-white md:py-24">
      <div className="container-site">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow text-white/70">{t("eyebrow")}</p>
            <h2 className="mt-3 text-title">{t("title")}</h2>
            <p className="mt-4 max-w-2xl text-white/70">{t("lead")}</p>
          </div>
          <Link
            href="/trainers"
            className="inline-flex items-center gap-2 rounded-full text-sm font-bold underline underline-offset-4 outline-none hover:text-white focus-visible:ring-3 focus-visible:ring-white/50 focus-visible:ring-offset-2 focus-visible:ring-offset-charcoal"
          >
            <span>{t("all")}</span>
            <ArrowRightIcon className="size-4" aria-hidden="true" />
          </Link>
        </div>

        {!state ? (
          <div
            role="status"
            aria-label={t("loading")}
            className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            {Array.from({ length: MAX_TRAINERS }).map((_, i) => (
              <div key={i} className="h-60 animate-pulse rounded-2xl bg-white/10" />
            ))}
          </div>
        ) : state.status === "error" ? (
          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/20 bg-white/5 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangleIcon className="mt-0.5 size-5 shrink-0 text-white" aria-hidden="true" />
              <div>
                <p className="font-bold">{t("errorTitle")}</p>
                <p className="mt-1 text-sm text-white/70">{t("errorText")}</p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="border-white/30 text-white hover:border-white/50 hover:bg-white/10"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCwIcon aria-hidden="true" />
              {t("retry")}
            </Button>
          </div>
        ) : state.trainers.length === 0 ? (
          <p className="mt-12 rounded-2xl border border-dashed border-white/25 px-6 py-10 text-center text-white/70">
            {t("empty")}
          </p>
        ) : (
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {state.trainers.map((trainer) => (
              <TrainerPreview key={trainer.id} trainer={trainer} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function TrainerPreview({ trainer }: { trainer: PublicTrainer }) {
  const t = useTranslations("Home.trainerHighlights");
  const style = CATEGORY_STYLE[trainer.category];
  const name = trainerName(trainer);
  const initials = name
    .replace(/^(Dr\.|Mr\.|Ms\.|Mrs\.)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("");

  return (
    <li>
      <article className="flex h-full flex-col rounded-2xl border border-white/15 bg-white/5 p-5">
        <div className="flex items-center justify-between gap-3">
          <span
            aria-hidden="true"
            className={cn(
              "grid size-12 shrink-0 place-items-center rounded-full text-sm font-bold",
              style.soft,
              style.text,
            )}
          >
            {initials}
          </span>
          <span
            className={cn("rounded-full px-2.5 py-1 text-[11px] font-bold", style.soft, style.text)}
          >
            {trainer.category}
          </span>
        </div>
        <h3 className="mt-4 text-lg leading-tight font-bold">{name}</h3>
        <p className="mt-1 text-sm font-semibold text-white/80">{trainer.headline}</p>
        <p className="mt-3 text-sm text-white/65">{trainer.role}</p>
        <Link
          href={`/trainers/${trainer.id}`}
          aria-label={t("viewProfileOf", { name })}
          className="group mt-auto inline-flex items-center gap-2 self-start pt-5 text-sm font-bold outline-none focus-visible:ring-3 focus-visible:ring-white/50"
        >
          <span className="underline decoration-white/40 underline-offset-4 transition-colors duration-300 group-hover:decoration-white">
            {t("viewProfile")}
          </span>
          <ArrowRightIcon
            className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-1.5 motion-reduce:transform-none"
            aria-hidden="true"
          />
        </Link>
      </article>
    </li>
  );
}
