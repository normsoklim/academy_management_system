import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const focus =
  "outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2";

type PaginationLinkProps = {
  href: string;
  rel?: "prev" | "next";
  "aria-current"?: "page";
  "aria-label"?: string;
  className?: string;
  children: ReactNode;
};

const item =
  "hover-motion inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm font-semibold";

function defaultLink({ href, children, ...props }: PaginationLinkProps) {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}

/** Accessible numbered pagination. Pass `renderLink` to use next-intl's Link. */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  previousLabel,
  nextLabel,
  pageLabel,
  navLabel,
  renderLink = defaultLink,
  className,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  previousLabel: string;
  nextLabel: string;
  pageLabel: (page: number) => string;
  navLabel: string;
  renderLink?: (props: PaginationLinkProps) => ReactNode;
  className?: string;
}) {
  if (totalPages < 2) return null;
  const current = Math.min(Math.max(1, page), totalPages);

  const items: Array<number | "gap-start" | "gap-end"> = [];
  if (totalPages <= 7) {
    for (let n = 1; n <= totalPages; n++) items.push(n);
  } else {
    const start = Math.max(2, current - 1);
    const end = Math.min(totalPages - 1, current + 1);
    items.push(1);
    if (start > 2) items.push("gap-start");
    for (let n = start; n <= end; n++) items.push(n);
    if (end < totalPages - 1) items.push("gap-end");
    items.push(totalPages);
  }

  return (
    <nav aria-label={navLabel} className={cn("mt-10", className)}>
      <ul className="flex flex-wrap items-center justify-center gap-2">
        {current > 1 && (
          <li>
            {renderLink({
              href: hrefFor(current - 1),
              rel: "prev",
              className: cn(item, focus, "border-border bg-card hover:bg-secondary"),
              children: previousLabel,
            })}
          </li>
        )}
        {items.map((entry) => (
          <li key={entry}>
            {typeof entry === "number" ? (
              renderLink({
                href: hrefFor(entry),
                "aria-current": entry === current ? "page" : undefined,
                "aria-label": pageLabel(entry),
                className: cn(
                  item,
                  focus,
                  entry === current
                    ? "border-ink bg-ink text-white"
                    : "border-border bg-card hover:bg-secondary",
                ),
                children: entry,
              })
            ) : (
              <span aria-hidden="true" className="px-1 text-muted-foreground">
                …
              </span>
            )}
          </li>
        ))}
        {current < totalPages && (
          <li>
            {renderLink({
              href: hrefFor(current + 1),
              rel: "next",
              className: cn(item, focus, "border-border bg-card hover:bg-secondary"),
              children: nextLabel,
            })}
          </li>
        )}
      </ul>
    </nav>
  );
}
