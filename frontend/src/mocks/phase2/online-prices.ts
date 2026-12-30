import type { CatalogCourse } from "@/features/learning/data";
import type { CoursePrice, Quote } from "@/lib/api/phase2";

import { isMember } from "./memberships";
import { usableCode } from "./promo-codes";
import { readPromotions } from "./promotions";
import { priceOnline, promotionState, withCode } from "./promotions-pricing";
import type { StoredOrder } from "./checkout-store";
import { readSettings } from "./system";

/**
 * What one online course costs this student now, or a visitor (`null`). Library, course page,
 * catalog and order all use this. It runs inside the checkout queue, so expired orders must be
 * settled before (`settleDueOrders`), never here. Only an order passes a discount `code`; one that
 * does not count leaves the price as it is and says why in `codeError`.
 */
export async function onlineQuote(
  course: Pick<CatalogCourse, "code" | "title" | "category" | "priceCents">,
  email: string | null,
  code: string | null = null,
): Promise<{
  quote: Quote;
  promotion: CoursePrice["promotion"];
  codeError: "codeInvalid" | "codeNotForCourse" | "codeNotBetter" | null;
}> {
  // The student's own unpaid order for this course holds the use it is priced with.
  const own = (o: StoredOrder) =>
    o.type === "online_course" && o.courseCode === course.code && o.payer.email === email;
  const [settings, saved, asMember] = await Promise.all([
    readSettings(),
    readPromotions(own),
    email ? isMember(email) : false,
  ]);
  const at = new Date().toISOString();
  const promotions = saved.filter(
    (p) => !p.deletedAt && promotionState(p, new Date(at)) === "running",
  );
  const priced = (member: boolean) =>
    priceOnline({
      course,
      promotions,
      at,
      asMember: member,
      memberPercent: settings.memberPercent,
      stacking: settings.discountStacking,
    });
  // As for a seat: the promotion is what a visitor gets, the price is what this student pays.
  const visitor = priced(false);
  const applied = visitor.discounts.find((d) => d.applied && d.promotionId);
  const promotion = promotions.find((p) => p.id === applied?.promotionId);
  let quote = asMember ? priced(true) : visitor;
  let codeError: Awaited<ReturnType<typeof onlineQuote>>["codeError"] = null;
  if (code) {
    const found = await usableCode(code, course.category, (o) => !o.closed && own(o));
    const better = typeof found === "string" ? null : withCode(quote, found);
    if (better) quote = better;
    else codeError = typeof found === "string" ? found : "codeNotBetter";
  }
  return {
    quote,
    codeError,
    promotion: promotion
      ? {
          type: promotion.type,
          name: promotion.name,
          percentOff: promotion.percentOff,
          endsAt: promotion.endsAt,
          priceCents: visitor.totalCents,
        }
      : null,
  };
}
