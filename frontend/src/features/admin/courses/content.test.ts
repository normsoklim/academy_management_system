import { describe, expect, it } from "vitest";

import { noContent, type CourseContent } from "@/features/catalog/content";

import { courseResolver, emptyParts, toContentRequest, toContentValues } from "./content";
import type { CourseFormInput } from "./schema";

const content: CourseContent = {
  objectives: [{ title: "Read a contract", text: "Find the key terms." }],
  skills: ["Contract review", "Drafting"],
  outline: [{ title: "Basics", text: "The parts.", topics: ["Parties", "Term"] }],
  agenda: [{ time: "09:00", title: "Welcome", text: "Who we are." }],
};

const form: CourseFormInput = {
  title: "Contract Basics",
  category: "LAW",
  level: "advanced",
  part: "1",
  mode: "in_person",
  durationKind: "short",
  durationLabel: "1 day",
  language: "en",
  audience: ["sme"],
  certificate: true,
  fee: 35,
  summary: "Example.",
  startsAt: "2027-01-23T08:30",
  endsAt: "2027-01-23T16:00",
  deadline: "2027-01-20T17:00",
  capacity: 20,
  trainerId: "",
  venue: "Example Hall",
  ...toContentValues(noContent),
};

const errorsOf = async (values: CourseFormInput) =>
  (await courseResolver(values, undefined, { fields: {}, shouldUseNativeValidation: false }))
    .errors;

describe("course page text", () => {
  it("turns lists into lines and back, keeping only the part the mode shows", () => {
    const values = toContentValues(content);
    expect(values.skills).toBe("Contract review\nDrafting");
    expect(values.outline[0].topics).toBe("Parties\nTerm");
    expect(toContentRequest({ ...values, mode: "hybrid" })).toEqual({ ...content, agenda: [] });
    expect(toContentRequest({ ...values, mode: "online_live" })).toEqual({
      ...content,
      outline: [],
    });
  });

  it("checks only the visible part, so a hidden one cannot block saving", async () => {
    const outline = [{ title: "", text: "", topics: "" }];
    const agenda = [{ time: "", title: "", text: "" }];
    const webinar = { ...form, mode: "online_live" as const, outline };
    expect(await errorsOf(webinar)).toEqual({});
    expect(await errorsOf({ ...form, agenda })).toEqual({});
    expect((await errorsOf({ ...form, outline })).outline).toBeDefined();
    expect((await errorsOf({ ...webinar, agenda })).agenda).toBeDefined();
  });

  it("names the empty parts, counting modules or the agenda by delivery mode", () => {
    expect(emptyParts({ ...noContent, mode: "hybrid" })).toEqual([
      "objectives",
      "outline",
      "skills",
    ]);
    expect(emptyParts({ ...noContent, mode: "online_live" })).toEqual([
      "objectives",
      "agenda",
      "skillsWebinar",
    ]);
    expect(emptyParts({ ...content, agenda: [], mode: "hybrid" })).toEqual([]);
  });
});
