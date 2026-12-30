"use client";

import { SearchIcon, XIcon } from "lucide-react";
import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { getPathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Header search (T3.6): an icon that expands into a box over the header row, so the nav does
// not move. A GET form (next/form, a client-side navigation) to /search?q=, which searches
// courses, events, trainers and pages.
export function HeaderSearch({ className }: { className?: string }) {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  const show = () => {
    flushSync(() => setOpen(true)); // The box is inert until this renders, so it cannot take focus.
    input.current?.form?.reset();
    input.current?.focus();
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  return (
    <div className={cn("relative", className)}>
      <button
        ref={button}
        type="button"
        aria-label={t("searchLabel")}
        aria-expanded={open}
        aria-controls={id}
        onClick={show}
        className="grid size-10 cursor-pointer place-items-center rounded-full transition-colors duration-200 hover:bg-secondary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
      >
        <SearchIcon aria-hidden="true" className="size-5" />
      </button>
      {/* Always mounted, so it can animate both ways; inert keeps it out of reach while closed. */}
      <Form
        id={id}
        inert={!open}
        // Only fetch the search page ahead of time once the box is open.
        prefetch={open ? null : false}
        action={getPathname({ locale, href: "/search" })}
        role="search"
        // next/form navigates on the client, so the header stays mounted: close the box.
        onSubmit={() => close(false)}
        onKeyDown={(e) => e.key === "Escape" && close(true)}
        onBlur={(e) => {
          // Close when focus leaves the form, unless something was typed.
          if (!e.currentTarget.contains(e.relatedTarget) && !input.current?.value) close(false);
        }}
        className={cn(
          "absolute top-1/2 right-0 z-10 -translate-y-1/2 transition-[width,opacity] duration-300 ease-out motion-reduce:transition-none",
          open ? "w-[min(20rem,calc(100vw-6rem))] opacity-100" : "w-10 opacity-0",
        )}
      >
        <label htmlFor={`${id}-q`} className="sr-only">
          {t("searchLabel")}
        </label>
        <SearchIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground"
        />
        <input
          ref={input}
          id={`${id}-q`}
          type="search"
          name="q"
          placeholder={t("searchPlaceholder")}
          className="h-11 w-full rounded-full border border-[#DDD8D0] bg-card pr-11 pl-11 text-sm shadow-[0_12px_32px_-12px_rgb(37_36_34/0.25)] outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
        />
        <button
          type="button"
          aria-label={t("searchClose")}
          onClick={() => close(true)}
          className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-secondary hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
        >
          <XIcon aria-hidden="true" className="size-4" />
        </button>
        <button type="submit" className="sr-only">
          {t("searchButton")}
        </button>
      </Form>
    </div>
  );
}
