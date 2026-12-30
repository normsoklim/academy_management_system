import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";

import type { Quote } from "@/lib/api/phase2";
import { features } from "@/lib/features";
import messages from "@/messages/en.json";

import { QuoteBreakdown } from "./QuoteBreakdown";

const line = { courseCode: "AI-1", title: "Paid course", quantity: 1, unitPriceCents: 10000 };
const discount = { promotionId: null, percentOff: null };
const quote: Quote = {
  kind: "enrollment",
  currency: "USD",
  lines: [
    { ...line, discountCents: 0, totalCents: 10000 },
    { ...line, courseCode: "AI-2", title: "Gift course", discountCents: 8000, totalCents: 0 },
  ],
  subtotalCents: 18000,
  discountCents: 8000,
  totalCents: 10000,
  isMember: false,
  discounts: [
    {
      ...discount,
      source: "buy_one_get_one",
      name: "Two for one",
      amountCents: 8000,
      applied: true,
      reason: null,
    },
    {
      ...discount,
      source: "member",
      name: "Member benefit",
      amountCents: 0,
      applied: false,
      reason: "not_member",
    },
  ],
  freeCourses: [],
};

const show = (q: Quote) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages}>
      <QuoteBreakdown quote={q} />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  features.membership = false;
});

describe("QuoteBreakdown", () => {
  it("shows the amounts the quote gives, the free course and why others were not used", () => {
    // With membership off, nobody is told about a member benefit.
    expect(show(quote)).not.toContain("Member benefit");
    features.membership = true;
    const html = show(quote);
    for (const text of [
      "$180.00",
      "−$80.00",
      "$100.00",
      "Gift course · Free",
      messages.Quote.others,
    ])
      expect(html.replaceAll("<!-- -->", "")).toContain(text);
    expect(html.replaceAll("<!-- -->", "")).toContain(
      `Member benefit: ${messages.Quote.reason.not_member}`,
    );
  });

  it("leaves the normal price out without a discount", () => {
    const html = show({ ...quote, discountCents: 0, discounts: [], lines: [quote.lines[0]!] });
    expect(html).not.toContain(messages.Quote.normal);
  });

  it("names a discount code", () => {
    const html = show({
      ...quote,
      discounts: [
        {
          source: "code",
          promotionId: "AIWEEK",
          name: "AIWEEK",
          percentOff: 25,
          amountCents: 8000,
          applied: true,
          reason: null,
        },
      ],
    });
    expect(html).toContain("Code AIWEEK (25%)");
  });
});
