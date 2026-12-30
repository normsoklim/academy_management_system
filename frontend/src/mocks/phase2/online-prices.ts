import type { CatalogCourse } from "@/features/learning/data";
import type { CoursePrice, Quote } from "@/lib/api/phase2";

import { isMember } from "./memberships";
import { readPromotions } from "./promotions";
import { priceOnline, promotionState } from "./promotions-pricing";
import { readSettings } from "./system";

/**
 * What one online course costs this student now, or a visitor (`null`). Library, course page,
 * catalog and order all use this. It runs inside the checkout queue, so expired orders must be
 * settled before (`settleDueOrders`), never here.
 */
export async function onlineQuote(
  course: Pick<CatalogCourse, "code" | "title" | "category" | "priceCents">,
  email: string | null,
): Promise<{ quote: Quote; promotion: CoursePrice["promotion"] }> {
  const [settings, saved, asMember] = await Promise.all([
    readSettings(),
    // The student's own unpaid order for this course holds the use it is priced with.
    readPromotions(
      (o) => o.type === "online_course" && o.courseCode === course.code && o.payer.email === email,
    ),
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
  return {
    quote: asMember ? priced(true) : visitor,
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
