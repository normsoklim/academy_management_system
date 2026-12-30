import { describe, expect, it } from "vitest";

import {
  descriptionParagraphs,
  eventFormSchema,
  eventRequestSchema,
  eventToForm,
  formToEventRequest,
} from "./schema";

const valid = {
  title: "Tax Update Seminar",
  category: "TAX" as const,
  type: "Seminar",
  venue: "Example Hall, Phnom Penh",
  summary: "A short summary.",
  startsAt: "2026-12-20T09:00:00+07:00",
  endsAt: "2026-12-20T12:00:00+07:00",
  description: ["First paragraph.", "Second paragraph."],
};

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues.map((i) => i.message) ?? [];

describe("eventRequestSchema", () => {
  it("accepts a valid event", () => {
    expect(eventRequestSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    [{ title: " " }, "titleRequired"],
    [{ title: "x".repeat(121) }, "titleTooLong"],
    [{ category: "XX" }, "categoryInvalid"],
    [{ type: "" }, "typeRequired"],
    [{ type: "x".repeat(41) }, "typeTooLong"],
    [{ startsAt: "2026-12-20 09:00" }, "startsAtInvalid"],
    [{ endsAt: "nope" }, "endsAtInvalid"],
    [{ endsAt: "2026-12-20T09:00:00+07:00" }, "endsBeforeStart"],
    [{ venue: "" }, "venueRequired"],
    [{ venue: "x".repeat(161) }, "venueTooLong"],
    [{ summary: "" }, "summaryRequired"],
    [{ summary: "x".repeat(301) }, "summaryTooLong"],
    [{ description: [] }, "descriptionRequired"],
    [{ description: ["x".repeat(2001)] }, "descriptionTooLong"],
    [{ description: Array.from({ length: 11 }, () => "p") }, "descriptionTooLong"],
  ])("rejects %j with %s", (patch, key) => {
    expect(messages(eventRequestSchema.safeParse({ ...valid, ...patch }))).toContain(key);
  });
});

describe("eventFormSchema", () => {
  const form = eventToForm(valid);

  it("round-trips form and request", () => {
    expect(eventFormSchema.safeParse(form).success).toBe(true);
    expect(formToEventRequest(form)).toEqual(valid);
  });

  it("splits paragraphs on blank lines", () => {
    expect(descriptionParagraphs("A\nstill A\n\n\n B \n  \nC")).toEqual(["A\nstill A", "B", "C"]);
  });

  it("requires a description and an end after the start", () => {
    expect(messages(eventFormSchema.safeParse({ ...form, description: " \n\n " }))).toContain(
      "descriptionRequired",
    );
    expect(messages(eventFormSchema.safeParse({ ...form, endsAt: form.startsAt }))).toContain(
      "endsBeforeStart",
    );
    expect(messages(eventFormSchema.safeParse({ ...form, startsAt: "" }))).toContain(
      "startsAtInvalid",
    );
  });
});
