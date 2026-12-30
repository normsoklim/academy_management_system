import { useTranslations } from "next-intl";

import { formatCents, type Quote } from "@/lib/api/phase2";
import { features } from "@/lib/features";

const ROW = "flex justify-between gap-4";

/** The API's price for a choice. Every amount comes from the quote. */
export function QuoteBreakdown({ quote }: { quote: Quote }) {
  const t = useTranslations("Quote");
  const applied = quote.discounts.filter((d) => d.applied);
  const unused = quote.discounts.filter(
    (d) => !d.applied && d.reason && (features.membership || d.source !== "member"),
  );
  const gifts = quote.lines.filter((l) => l.totalCents === 0 && l.discountCents > 0);

  return (
    <div className="text-sm">
      <dl className="flex flex-col gap-2">
        {quote.discountCents > 0 ? (
          <div className={ROW}>
            <dt>{t("normal")}</dt>
            <dd className="font-semibold">{formatCents(quote.subtotalCents)}</dd>
          </div>
        ) : null}
        {applied.map((d) => (
          <div key={`${d.source}-${d.promotionId}`} className={`${ROW} text-status-open`}>
            <dt className="min-w-0">
              {d.source === "code" ? t("code", { code: d.name }) : d.name}
              {d.percentOff === null ? null : ` (${d.percentOff}%)`}
              {d.source === "buy_one_get_one"
                ? gifts.map((line) => (
                    <span key={line.courseCode} className="block text-xs">
                      {line.title} · {t("free")}
                    </span>
                  ))
                : null}
            </dt>
            <dd className="font-semibold">−{formatCents(d.amountCents)}</dd>
          </div>
        ))}
        <div className={`${ROW} text-lg font-bold`}>
          <dt>{t("total")}</dt>
          <dd>{formatCents(quote.totalCents)}</dd>
        </div>
      </dl>
      {unused.length > 0 ? (
        <details className="mt-3 text-xs text-muted-foreground">
          <summary className="cursor-pointer rounded font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
            {t("others")}
          </summary>
          <ul className="mt-2 flex flex-col gap-1">
            {unused.map((d) => (
              <li key={`${d.source}-${d.promotionId}`}>
                {d.name}: {t(`reason.${d.reason!}`)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
