import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { courses } from "@/features/catalog/data";
import type { Quote } from "@/lib/api/phase2";
import messages from "@/messages/en.json";

import { OfferingSummary } from "./EnrollmentSummary";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("../../catalog/components/CoursePrice", async (load) => ({
  ...(await load<object>()),
  CoursePrice: () => "member price $27.00",
  CoursePrices: ({ children }: { children: React.ReactNode }) => children,
}));

const course = courses.find((c) => c.code === "HR2701-101")!;
const paid = { courseCode: course.code, title: course.title, quantity: 1, unitPriceCents: 3000 };
const quote: Quote = {
  kind: "enrollment",
  currency: "USD",
  lines: [
    { ...paid, discountCents: 0, totalCents: 3000 },
    { ...paid, courseCode: "IT2701-101", title: "Gift", discountCents: 3000, totalCents: 0 },
  ],
  subtotalCents: 6000,
  discountCents: 3000,
  totalCents: 3000,
  isMember: true,
  discounts: [],
  freeCourses: [],
};
const show = (q: Quote) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="Asia/Phnom_Penh">
      <OfferingSummary course={course} quote={q} />
    </NextIntlClientProvider>,
  );

it("shows a member the total to pay, not the member price, once a free course is picked", () => {
  expect(show({ ...quote, lines: quote.lines.slice(0, 1) })).toContain("$27.00");
  const html = show(quote);
  expect(html).not.toContain("$27.00");
  expect(html).toContain('font-bold">$30.00</strong>');
});
