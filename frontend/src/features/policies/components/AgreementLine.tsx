import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

/** The sentence above a button that commits to something, linking to the policies. */
export function AgreementLine({
  kind,
  className,
}: {
  kind: "account" | "enroll" | "pay" | "contact";
  className?: string;
}) {
  const t = useTranslations("Agreement");
  if (!features.policies) return null;

  // A new tab, so nobody loses a half-filled form.
  const link = (href: string) =>
    function PolicyLink(chunks: ReactNode) {
      return (
        <Link
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded font-semibold underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {chunks}
          <span className="sr-only"> {t("newTab")}</span>
        </Link>
      );
    };

  return (
    <p className={cn("text-sm leading-relaxed text-muted-foreground", className)}>
      {t.rich(kind, {
        terms: link("/terms"),
        privacy: link("/privacy"),
        refunds: link("/refunds"),
      })}
    </p>
  );
}
