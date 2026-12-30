import { useTranslations } from "next-intl";

import type { Updates } from "@/features/catalog/components/CoursePrice";
import { formatCents } from "@/lib/api/phase2";
import { cn } from "@/lib/utils";

/** The price the API gives this member, the normal one crossed out, and which discount it is. */
export function MemberPrice({
  price,
  className,
  pillClassName,
}: {
  price: Updates[string];
  className: string;
  pillClassName?: string;
}) {
  const t = useTranslations("Catalog.price");
  if (price?.priceCents === undefined) return null;
  const { priceCents, yourPriceCents = priceCents, promotion } = price;
  const lower = yourPriceCents < priceCents;
  return (
    <>
      <span className={cn("font-extrabold text-brand-deep", className)}>
        {formatCents(yourPriceCents)}
      </span>
      {lower ? (
        <>
          <s className="text-sm text-muted-foreground">
            <span className="sr-only">{t("normal")} </span>
            {formatCents(priceCents)}
          </s>
          <span
            className={cn(
              "rounded-full bg-brand/10 px-2.5 py-1 text-xs font-bold text-brand-deep",
              pillClassName,
            )}
          >
            {promotion?.priceCents === yourPriceCents ? promotion.name : t("member")}
          </span>
        </>
      ) : null}
    </>
  );
}
