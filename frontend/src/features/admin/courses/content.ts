// Course page text (D62): form values <-> API lists.
import { zodResolver } from "@hookform/resolvers/zod";
import type { Resolver } from "react-hook-form";

import type { CourseContent } from "@/features/catalog/content";

import { courseFormSchema, linesOf, type CourseFormInput } from "./schema";

type ContentValues = Pick<CourseFormInput, "objectives" | "skills" | "outline" | "agenda">;

export const toContentValues = (course: CourseContent): ContentValues => ({
  objectives: course.objectives.map((item) => ({ ...item })),
  skills: course.skills.join("\n"),
  outline: course.outline.map((item) => ({ ...item, topics: item.topics.join("\n") })),
  agenda: course.agenda.map((item) => ({ ...item })),
});

/** A webinar has an agenda and no modules; every other course the reverse. */
export const withoutHidden = <T extends Pick<CourseFormInput, "mode" | "outline" | "agenda">>(
  values: T,
): T => (values.mode === "online_live" ? { ...values, outline: [] } : { ...values, agenda: [] });

export const toContentRequest = (
  values: ContentValues & Pick<CourseFormInput, "mode">,
): CourseContent => {
  const { objectives, skills, outline, agenda } = withoutHidden(values);
  return {
    objectives,
    skills: linesOf(skills),
    outline: outline.map((item) => ({ ...item, topics: linesOf(item.topics) })),
    agenda,
  };
};

/** Labels (under form.content) of the parts a saved course leaves empty. */
export const emptyParts = (course: CourseContent & Pick<CourseFormInput, "mode">) => {
  const webinar = course.mode === "online_live";
  return [
    !course.objectives.length && ("objectives" as const),
    !(webinar ? course.agenda : course.outline).length &&
      (webinar ? ("agenda" as const) : ("outline" as const)),
    !course.skills.length && (webinar ? ("skillsWebinar" as const) : ("skills" as const)),
  ].filter((part) => part !== false);
};

const resolve = zodResolver(courseFormSchema);

// The hidden part is left out of the check, or its errors would block saving with nothing to see.
export const courseResolver: Resolver<CourseFormInput> = (values, context, options) =>
  resolve(withoutHidden(values), context, options);
