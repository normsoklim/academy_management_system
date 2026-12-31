import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { features } from "@/lib/features";
import messages from "@/messages/en.json";

import { AgreementLine } from "./AgreementLine";

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));

const render = (kind: "account" | "enroll" | "pay" | "contact") =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={messages}>
      <AgreementLine kind={kind} />
    </NextIntlClientProvider>,
  );
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

const before = features.policies;
afterEach(() => {
  features.policies = before;
});

describe("AgreementLine", () => {
  it("shows nothing while the flag is off", () => {
    features.policies = false;
    expect(render("enroll")).toBe("");
  });

  it.each([
    ["account", ["/terms", "/privacy"]],
    ["enroll", ["/terms", "/privacy", "/refunds"]],
    ["pay", ["/terms", "/refunds"]],
    ["contact", ["/privacy"]],
  ] as const)("links the policies that %s mentions, in a new tab", (kind, links) => {
    features.policies = true;
    const html = render(kind);
    expect(hrefs(html)).toEqual(links);
    expect(html.match(/target="_blank"/g)).toHaveLength(links.length);
  });
});
