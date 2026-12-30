import { ArrowUpRight, User } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";

// Developer reference for T0.5. English-only and hidden in production, so strings stay inline.
export const metadata: Metadata = { title: "Design tokens", robots: { index: false } };

const surfaces = [
  { name: "background", className: "bg-background", hex: "#f9fbfc" },
  { name: "card", className: "bg-card", hex: "#ffffff" },
  { name: "cream", className: "bg-cream", hex: "#f5f4ef" },
  { name: "nav-pill", className: "bg-nav-pill", hex: "#f1f5f1" },
  { name: "border", className: "bg-border", hex: "#e9e7e1" },
  { name: "charcoal", className: "bg-charcoal", hex: "#1d2220", dark: true },
  { name: "footer", className: "bg-footer", hex: "#18211b", dark: true },
  { name: "ink", className: "bg-ink", hex: "#252422", dark: true },
];

const brand = [
  { name: "brand / primary", className: "bg-brand", hex: "#e93d36" },
  { name: "brand-deep", className: "bg-brand-deep", hex: "#b63433" },
  { name: "brand-section-from", className: "bg-brand-section-from", hex: "#d13a35" },
  { name: "brand-section-to", className: "bg-brand-section-to", hex: "#ab2a27" },
  { name: "muted-foreground", className: "bg-muted-foreground", hex: "#6a6863" },
];

const categories = [
  { code: "AI", label: "Artificial Intelligence", chip: "bg-cat-ai-soft text-cat-ai" },
  { code: "LAW", label: "Legal", chip: "bg-cat-law-soft text-cat-law" },
  { code: "TAX", label: "Tax", chip: "bg-cat-tax-soft text-cat-tax" },
  { code: "HR", label: "Human Resources", chip: "bg-cat-hr-soft text-cat-hr" },
  { code: "IT", label: "Information Technology", chip: "bg-cat-it-soft text-cat-it" },
  { code: "BUS", label: "Business", chip: "bg-cat-bus-soft text-cat-bus" },
];

const statuses = [
  { label: "Open", className: "bg-status-open-soft text-status-open" },
  { label: "Few seats left", className: "bg-status-few-soft text-status-few" },
  { label: "Waitlist", className: "bg-status-waitlist-soft text-status-waitlist" },
  { label: "Closed", className: "bg-status-closed-soft text-status-closed" },
  { label: "Completed", className: "bg-ink text-white" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-12">
      <p className="eyebrow mb-6 text-brand">{title}</p>
      {children}
    </section>
  );
}

function Swatch({
  name,
  className,
  hex,
  dark,
}: {
  name: string;
  className: string;
  hex: string;
  dark?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div className={`h-20 ${className} ${dark ? "" : "border-b border-border"}`} />
      <div className="p-3 text-sm">
        <p className="font-semibold">{name}</p>
        <p className="font-mono text-xs text-muted-foreground">{hex}</p>
      </div>
    </div>
  );
}

export default function TokensPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <main className="container-site py-16">
      <p className="eyebrow border-l border-foreground/30 pl-3">Design system base · T0.5</p>
      <h1 className="mt-4 text-display">
        Grow your legal career with us. <span className="text-brand-deep">Academy</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lead text-muted-foreground">
        Colors, type, radius and buttons taken from the prototype. Body text uses Google Sans Flex;
        Khmer falls back to Kantumruy Pro: សូមស្វាគមន៍មកកាន់បណ្ឌិត្យសភា។
      </p>

      <Section title="Surfaces">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {surfaces.map((s) => (
            <Swatch key={s.name} {...s} />
          ))}
        </div>
      </Section>

      <Section title="Brand">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {brand.map((s) => (
            <Swatch key={s.name} {...s} dark />
          ))}
        </div>
        <div className="mt-6 rounded-2xl bg-linear-to-br from-brand-section-from to-brand-section-to p-8 text-center text-white">
          <p className="eyebrow">Practical skills for today&apos;s opportunities</p>
          <p className="mt-2 text-title">Our Core Training Courses</p>
        </div>
      </Section>

      <Section title="Type scale">
        <div className="space-y-6">
          <p className="text-display">Display / hero</p>
          <p className="text-title">Title / section heading</p>
          <p className="text-title uppercase">We focus on training &amp; internship.</p>
          <p className="text-subtitle">Subtitle / card heading</p>
          <p className="text-xl font-semibold tracking-tight">Item title · Business Consultancy</p>
          <p className="max-w-2xl text-lead text-muted-foreground">
            Lead · Ann &amp; Associates offers professional training and internship programs
            designed to develop the next generation of legal, tax, and business professionals.
          </p>
          <p className="text-sm text-muted-foreground">Body small · Training participant</p>
          <p className="eyebrow text-brand">Eyebrow · Our programs</p>
          <p className="font-mono text-lg font-semibold">
            AI2602-101 · STU-2026-00001 · ENR-2026-000001
          </p>
        </div>
      </Section>

      <Section title="Categories and statuses">
        <div className="flex flex-wrap gap-3">
          {categories.map((c) => (
            <span
              key={c.code}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm ${c.chip}`}
            >
              <span className="font-mono font-semibold">{c.code}2701-101</span>
              <span className="text-foreground">{c.label}</span>
            </span>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {statuses.map((s) => (
            <span
              key={s.label}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${s.className}`}
            >
              {s.label}
            </span>
          ))}
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-4">
          <Button>
            Explore courses <ArrowUpRight data-icon="inline-end" />
          </Button>
          <Button variant="outline">Apply Now</Button>
          <Button variant="secondary">Academy Contact</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="link">
            Read More <ArrowUpRight data-icon="inline-end" />
          </Button>
          <Button size="lg">
            <User data-icon="inline-start" /> Login / Register
          </Button>
          <Button size="sm">Register</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl bg-footer p-8">
          <Button variant="inverse">Contact us</Button>
          <Button>
            Enroll Now <ArrowUpRight data-icon="inline-end" />
          </Button>
          <Button variant="inverse" size="icon" aria-label="Open">
            <ArrowUpRight />
          </Button>
        </div>
      </Section>

      <Section title="Radius and surfaces">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-card p-6">
            <p className="font-semibold">Card · radius lg (16px)</p>
          </div>
          <div className="rounded-xl border border-border bg-cream p-6">
            <p className="eyebrow">Who we are</p>
            <p className="mt-4 text-subtitle">Cream card · xl</p>
          </div>
          <div className="rounded-xl bg-charcoal p-6 text-white">
            <p className="eyebrow">What we do</p>
            <p className="mt-4 text-subtitle">Charcoal card</p>
          </div>
        </div>
      </Section>
    </main>
  );
}
