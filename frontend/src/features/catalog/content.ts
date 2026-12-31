/**
 * The text of a course page (D62). An empty list hides its section. Webinars show the agenda, every
 * other course the outline.
 */
export type CourseContent = {
  objectives: { title: string; text: string }[];
  /** Short names of what people can do afterwards. */
  skills: string[];
  /** The modules, in order. */
  outline: { title: string; text: string; topics: string[] }[];
  agenda: { time: string; title: string; text: string }[];
};

export const noContent: CourseContent = { objectives: [], skills: [], outline: [], agenda: [] };
