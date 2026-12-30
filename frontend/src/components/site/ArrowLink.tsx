import { ArrowUpRightIcon } from "lucide-react";
import type { ComponentProps } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

// Bold text link with a diagonal arrow ("Read More ↗", "Meet the academy ↗").
// In-page anchors ("#section") render a plain <a> so the locale prefix is not added.
export function ArrowLink({
  className,
  children,
  href,
  underline = false,
  ...props
}: ComponentProps<typeof Link> & { underline?: boolean }) {
  const classes = cn(
    "group inline-flex w-fit items-center gap-5 text-sm font-bold focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none",
    underline ? "border-b-2 border-brand pb-1.5 hover:border-foreground" : "hover:text-brand-deep",
    className,
  );
  const content = (
    <>
      <span>{children}</span>
      <ArrowUpRightIcon
        className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
        aria-hidden="true"
      />
    </>
  );

  if (typeof href === "string" && href.startsWith("#")) {
    return (
      <a href={href} className={classes}>
        {content}
      </a>
    );
  }

  return (
    <Link href={href} className={classes} {...props}>
      {content}
    </Link>
  );
}
