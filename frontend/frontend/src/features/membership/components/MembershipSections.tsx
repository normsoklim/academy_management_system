import { useTranslations } from "next-intl";

import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { features } from "@/lib/features";

import { ExampleAmount, PercentText } from "./MemberPercent";
import { PlanCard } from "./PlanCard";

// With the membership flag off this is the Phase 1 page: information only, price "coming soon".
export const INQUIRY_HREF = "/contact#inquiry";

export function MembershipHero() {
  const t = useTranslations("Membership");

  return (
    <section className="-mt-19 bg-cream pt-19">
      <div className="container-site pt-8 pb-20 md:pb-24">
        <Breadcrumbs items={[{ label: t("crumb") }]} />
        <div className="mt-14 grid items-center gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-18">
          <div>
            <p className="eyebrow text-brand-deep">{t("hero.eyebrow")}</p>
            <h1 className="mt-4 text-mega">
              {t.rich("hero.title", { br: () => <br /> })}
              <span className="text-brand" aria-hidden="true">
                .
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-foreground/80">
              <PercentText id="hero.lead" />
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant={features.membership ? "secondary" : "default"}>
                <Link href={INQUIRY_HREF}>{t("hero.ask")}</Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <a href="#how-it-works">{t("hero.howItWorks")}</a>
              </Button>
            </div>
          </div>

          <PlanCard />
        </div>
      </div>
    </section>
  );
}

const steps = ["account", "start", "register"] as const;

export function StepsSection() {
  const t = useTranslations("Membership.steps");

  return (
    <section id="how-it-works" className="container-site scroll-mt-28 py-20 md:py-24">
      <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
      <h2 className="mt-4 text-title">{t("title")}</h2>
      <ol className="mt-11 grid gap-5 md:grid-cols-3">
        {steps.map((key, i) => (
          <li key={key} className="rounded-3xl bg-cream p-7 md:p-8">
            <span className="font-mono text-sm font-bold text-brand-deep">
              {String(i + 1).padStart(2, "0")}
            </span>
            <h3 className="mt-4 text-xl font-bold">{t(`${key}.title`)}</h3>
            <p className="mt-2.5 leading-relaxed text-foreground/80">
              {key === "register" ? <PercentText id="steps.register.text" /> : t(`${key}.text`)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const chips = ["earlyBird", "group", "promotions"] as const;

export function PricingSection() {
  const t = useTranslations("Membership");
  const row = "flex justify-between gap-4 border-t py-3.5";

  return (
    <section className="container-site grid gap-6 pb-20 md:pb-24 lg:grid-cols-2">
      <div className="rounded-[1.75rem] bg-charcoal p-8 text-white md:p-10">
        <p className="eyebrow text-[#ff8a8e]">{t("example.eyebrow")}</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight">{t("example.course")}</h2>
        <p className="mt-1.5 font-mono text-sm text-white/75">{t("example.code")}</p>
        <dl className="mt-7">
          <div className={`${row} border-white/15`}>
            <dt className="text-white/80">{t("example.fullPrice")}</dt>
            <dd>
              <ExampleAmount of="full" />
            </dd>
          </div>
          <div className={`${row} border-white/15`}>
            <dt className="text-white/80">
              <PercentText id="example.discount" />
            </dt>
            <dd className="text-emerald-300">
              <ExampleAmount of="discount" />
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/30 pt-4 text-xl font-bold">
            <dt>{t("example.total")}</dt>
            <dd>
              <ExampleAmount of="total" />
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-[1.75rem] border border-border bg-card p-8 md:p-10">
        <p className="eyebrow text-brand-deep">{t("stacking.eyebrow")}</p>
        <h2 className="mt-4 text-3xl font-bold tracking-tight">{t("stacking.title")}</h2>
        <p className="mt-3.5 leading-relaxed text-foreground/80">{t("stacking.text")}</p>
        <ul className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
          {chips.map((key) => (
            <li key={key} className="rounded-full bg-cream px-3.5 py-1.5">
              {t(`stacking.${key}`)}
            </li>
          ))}
          <li className="rounded-full bg-brand/10 px-3.5 py-1.5 text-brand-deep">
            <PercentText id="stacking.member" />
          </li>
        </ul>
      </div>
    </section>
  );
}

const rules = features.membership
  ? (["renewalOpen", "cancel", "expiredOpen", "termsOpen"] as const)
  : (["renewal", "cancel", "expired", "terms"] as const);

export function ManageSection() {
  const t = useTranslations("Membership.manage");

  return (
    <section className="bg-cream py-20 md:py-24">
      <div className="container-site grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-20">
        <div>
          <p className="eyebrow text-brand-deep">{t("eyebrow")}</p>
          <h2 className="mt-4 text-title">{t("title")}</h2>
          <p className="mt-4 leading-relaxed text-foreground/80">{t("text")}</p>
        </div>
        <dl className="border-b border-border">
          {rules.map((key) => (
            <div
              key={key}
              className="grid gap-2 border-t border-border py-5 sm:grid-cols-[10rem_1fr] sm:gap-6"
            >
              <dt className="font-bold">{t(`${key}.term`)}</dt>
              <dd className="leading-relaxed text-foreground/80">{t(`${key}.text`)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
