"use client";

import { InboxIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_CODES, CategoryBadge } from "@/components/ui/category-badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { ToastProvider, useToast } from "@/components/ui/toast";

const TONES: Array<{ tone: StatusTone; label: string }> = [
  { tone: "neutral", label: "Neutral" },
  { tone: "success", label: "Success" },
  { tone: "warning", label: "Warning" },
  { tone: "danger", label: "Danger" },
  { tone: "info", label: "Info" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-border py-10">
      <h2 className="eyebrow mb-6 text-brand-deep">{title}</h2>
      {children}
    </section>
  );
}

function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap gap-3">
      <Button
        type="button"
        onClick={() =>
          toast({
            title: "Registration saved",
            description: "The student will receive a confirmation email.",
            tone: "success",
          })
        }
      >
        Show success toast
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          toast({
            title: "Could not save",
            description: "Check the form and try again.",
            tone: "error",
            duration: 0,
          })
        }
      >
        Show error toast
      </Button>
    </div>
  );
}

export function ComponentsShowcase() {
  const [page, setPage] = useState(2);

  return (
    <ToastProvider>
      <main className="mx-auto w-full max-w-5xl px-5 py-10 md:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow text-brand">Design system</p>
            <h1 className="mt-2 text-title">Base components</h1>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              T1.3 reference: every shared UI primitive in light and error states. Keyboard focus is
              visible on every control.
            </p>
          </div>
          <Link
            href="/dev/tokens"
            className="text-sm font-bold underline underline-offset-4 outline-none hover:text-brand-deep focus-visible:ring-3 focus-visible:ring-ring"
          >
            Design tokens
          </Link>
        </div>

        <Section title="Button">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="link">Link</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <Button disabled>Disabled</Button>
          </div>
        </Section>

        <Section title="Form fields">
          <form className="grid gap-5 md:grid-cols-2" onSubmit={(event) => event.preventDefault()}>
            <FormField label="Full name" required hint="As it should appear on the certificate.">
              <Input name="name" placeholder="Sreyneang LIM" autoComplete="name" />
            </FormField>
            <FormField label="Email" error="Enter a valid email address." required>
              <Input name="email" type="email" defaultValue="not-an-email" autoComplete="email" />
            </FormField>
            <FormField label="Category">
              <Select name="category" defaultValue="AI">
                {CATEGORY_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Notes" hint="Optional. Maximum 500 characters.">
              <Textarea name="notes" placeholder="Anything the Academy should know." />
            </FormField>
            <FormField label="Send me updates about new courses" className="md:col-span-2">
              <Checkbox name="terms" defaultChecked />
            </FormField>
            <div className="md:col-span-2">
              <Button type="submit">Submit</Button>
            </div>
          </form>
        </Section>

        <Section title="Card">
          <div className="grid gap-5 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Double Your Productivity With AI</CardTitle>
                <CardDescription>
                  A practical course for teams adopting everyday AI tools.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                15–16 January 2027 · Phnom Penh · $180
              </CardContent>
            </Card>
            <Card className="bg-charcoal text-white">
              <CardHeader>
                <CardTitle>Dark surface card</CardTitle>
                <CardDescription className="text-white/70">
                  Used for feature and callout blocks.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </Section>

        <Section title="Category badge">
          <div className="flex flex-wrap gap-2">
            {CATEGORY_CODES.map((code) => (
              <CategoryBadge key={code} category={code} />
            ))}
          </div>
        </Section>

        <Section title="Status badge">
          <div className="flex flex-wrap gap-2">
            {TONES.map(({ tone, label }) => (
              <StatusBadge key={tone} tone={tone}>
                {label}
              </StatusBadge>
            ))}
          </div>
        </Section>

        <Section title="Pagination">
          <Pagination
            page={page}
            totalPages={12}
            hrefFor={(n) => `/dev/components?page=${n}`}
            previousLabel="Previous"
            nextLabel="Next"
            pageLabel={(n) => `Page ${n}`}
            navLabel="Pagination example"
            renderLink={({ href, children, ...props }) => (
              <a
                href={href}
                {...props}
                onClick={(event) => {
                  event.preventDefault();
                  setPage(Number(new URL(href, "http://localhost").searchParams.get("page")));
                }}
              >
                {children}
              </a>
            )}
            className="mt-0"
          />
        </Section>

        <Section title="Skeleton">
          <div role="status" aria-label="Loading example" className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        </Section>

        <Section title="Empty state">
          <EmptyState
            icon={InboxIcon}
            title="No registrations yet"
            description="New enrollments will appear here as soon as students register."
            action={
              <Button type="button" variant="outline">
                Browse courses
              </Button>
            }
          />
        </Section>

        <Section title="Toast">
          <ToastDemo />
        </Section>

        <Section title="Dialog">
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" variant="outline">
                Open dialog
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Publish this course?</DialogTitle>
                <DialogDescription>
                  Published courses are visible on the public catalog. You can archive them later.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button">Publish</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Section>
      </main>
    </ToastProvider>
  );
}
