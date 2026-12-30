"use client";

import { useQuote } from "@/features/checkout/useQuote";
import { groupsOpen } from "@/lib/features";

import { QuoteBreakdown } from "../../checkout/components/QuoteBreakdown";
import type { Course } from "../data";
import { useLiveCourse, type LiveCourse } from "./CoursePrice";

/** How one seat's price is made up, when there is more to it than the fee. */
export function PriceDetails({ course }: { course: Course }) {
  const live = useLiveCourse<LiveCourse>(course);
  const takesRegistrations = (live.status === "open" || live.status === "few") && !live.full;
  const { quote } = useQuote(
    groupsOpen && takesRegistrations && course.fee !== 0
      ? { kind: "enrollment", courseCode: course.code }
      : null,
  );
  if (!quote || (quote.discountCents === 0 && quote.freeCourses.length === 0)) return null;
  return (
    <div className="mt-4 border-t border-border pt-4">
      <QuoteBreakdown quote={quote} />
    </div>
  );
}
