import { describe, expect, it } from "vitest";

import {
  answeredInTime,
  canSetInquiryStatus,
  isOverdue,
  mailtoHref,
  matchesInquiryFilters,
  messagePreview,
  parseInquiryFilters,
  receivedAt,
  replyDueAt,
  subjectOf,
} from "./rules";

describe("parseInquiryFilters", () => {
  it("keeps valid status and topic values and drops unknown ones", () => {
    const valid = parseInquiryFilters(new URLSearchParams("status=open&topic=corporate"));
    expect(valid).toEqual({ status: "open", topic: "corporate" });

    const invalid = parseInquiryFilters(new URLSearchParams("status=archived&topic=billing"));
    expect(invalid).toEqual({ status: "", topic: "" });
  });
});

describe("matchesInquiryFilters", () => {
  const inquiry = { status: "open" as const, topic: "training" as const };

  it("matches when filters are empty or match the inquiry", () => {
    expect(matchesInquiryFilters(inquiry, { status: "", topic: "" })).toBe(true);
    expect(matchesInquiryFilters(inquiry, { status: "open", topic: "training" })).toBe(true);
  });

  it("rejects non-matching status or topic", () => {
    expect(matchesInquiryFilters(inquiry, { status: "closed", topic: "" })).toBe(false);
    expect(matchesInquiryFilters(inquiry, { status: "", topic: "events" })).toBe(false);
  });
});

describe("canSetInquiryStatus", () => {
  it("only allows changing to the other status", () => {
    expect(canSetInquiryStatus("open", "closed")).toBe(true);
    expect(canSetInquiryStatus("closed", "open")).toBe(true);
    expect(canSetInquiryStatus("open", "open")).toBe(false);
    expect(canSetInquiryStatus("closed", "closed")).toBe(false);
  });
});

describe("messagePreview", () => {
  it("collapses whitespace and truncates long messages", () => {
    expect(messagePreview("Hello\n  world\tthere", 40)).toBe("Hello world there");
    expect(messagePreview("a ".repeat(60), 20)).toBe("a a a a a a a a a a…");
  });
});

describe("subjectOf", () => {
  it("ends a long first line on a whole word", () => {
    const line =
      "We would like to arrange an in-house AI workflow workshop for 18 finance and operations staff";
    expect(subjectOf(`${line}\nThank you.`)).toBe(
      "We would like to arrange an in-house AI workflow workshop…",
    );
  });

  it("cuts a line without spaces at the limit", () => {
    expect(subjectOf("ក".repeat(80))).toBe(`${"ក".repeat(59)}…`);
  });
});

// Times are Cambodia local (+07:00). 2026-12-18 is a Friday.
const at = (local: string) => Date.parse(`${local}+07:00`);
const due = (local: string) => replyDueAt(`${local}+07:00`);

describe("1 business day promise", () => {
  it("runs to the same time on the next weekday", () => {
    expect(due("2026-12-15T15:20:00")).toBe(at("2026-12-16T15:20:00"));
    expect(due("2026-12-18T15:00:00")).toBe(at("2026-12-21T15:00:00"));
  });

  it("starts a weekend message on Monday", () => {
    expect(due("2026-12-19T10:00:00")).toBe(at("2026-12-22T00:00:00"));
    expect(due("2026-12-20T23:00:00")).toBe(at("2026-12-22T00:00:00"));
  });

  it("uses the Cambodia day, not the UTC day", () => {
    // Friday 20:00 UTC is already Saturday in Cambodia.
    expect(replyDueAt("2026-12-18T20:00:00Z")).toBe(at("2026-12-22T00:00:00"));
  });

  it("marks only open inquiries past the due time as overdue", () => {
    const createdAt = "2026-12-21T09:00:00+07:00";
    expect(isOverdue({ status: "open", createdAt }, at("2026-12-22T09:00:00"))).toBe(false);
    expect(isOverdue({ status: "open", createdAt }, at("2026-12-22T09:01:00"))).toBe(true);
    expect(isOverdue({ status: "closed", createdAt }, at("2026-12-30T09:00:00"))).toBe(false);
  });
});

describe("answeredInTime", () => {
  const now = at("2026-12-22T12:00:00");
  const row = (created: string, closed: string | null) => ({
    createdAt: `${created}+07:00`,
    closedAt: closed && `${closed}+07:00`,
  });

  it("counts only inquiries closed this month", () => {
    const rows = [
      row("2026-12-14T09:00:00", "2026-12-15T08:00:00"),
      row("2026-12-14T09:00:00", "2026-12-17T09:00:00"),
      row("2026-11-02T09:00:00", "2026-11-02T10:00:00"),
      row("2026-12-21T09:00:00", null),
    ];
    expect(answeredInTime(rows, now)).toBe(50);
  });

  it("is null when nothing was closed this month", () => {
    expect(answeredInTime([row("2026-12-21T09:00:00", null)], now)).toBeNull();
  });
});

describe("receivedAt", () => {
  const now = at("2026-12-22T12:00:00");
  const label = (local: string) => receivedAt(`${local}+07:00`, now);

  it("shortens by age", () => {
    expect(label("2026-12-22T08:55:00")).toEqual({ today: true, text: "08:55" });
    expect(label("2026-12-18T14:02:00")).toEqual({ today: false, text: "Fri 14:02" });
    expect(label("2026-12-11T14:02:00")).toEqual({ today: false, text: "11 Dec" });
    expect(label("2025-12-11T14:02:00")).toEqual({ today: false, text: "11 Dec 2025" });
  });
});

describe("mailtoHref", () => {
  it("encodes the address, subject and text so they cannot add headers", () => {
    expect(mailtoHref("a?bcc=x@example.com", "Re: A & B", "Hi\nthere")).toBe(
      "mailto:a%3Fbcc%3Dx@example.com?subject=Re%3A%20A%20%26%20B&body=Hi%0D%0Athere",
    );
  });
});
