import type { CatalogCourse } from "@/features/learning/data";

// The right answers live only here: features/learning/data.ts is also used by the public catalog.
export type AnsweredQuestion = {
  id: string;
  kind: "single" | "multiple";
  text: string;
  options: { id: string; text: string }[];
  /** Ids of all the right options. */
  right: string[];
  /** What to read again after a wrong answer, written by the trainer. */
  lookAgain: string | null;
};

const question = (
  n: number,
  text: string,
  options: string[],
  right: number[],
  lookAgain: string | null,
  kind: AnsweredQuestion["kind"] = "single",
): AnsweredQuestion => ({
  id: `q${n + 1}`,
  kind,
  text,
  options: options.map((text, i) => ({ id: `o${i + 1}`, text })),
  right: right.map((i) => `o${i + 1}`),
  lookAgain,
});

// The quiz of the LMS design.
const decks = (
  [
    [
      "What should each slide carry?",
      [
        "As much of the report as fits",
        "One idea",
        "Three bullet points",
        "A summary of the slide before",
      ],
      1,
      "One idea per slide, from Building the slides",
    ],
    [
      "You ask AI for a five-slide deck and get twelve. What do you do first?",
      [
        "Delete seven slides at random",
        "Make the font smaller",
        "Say which slide matters most and set the limit again",
        "Start over in another tool",
      ],
      2,
      "Setting limits, from Building the slides",
    ],
    [
      "Which headline is the most useful?",
      [
        "Q3 sales overview",
        "Sales",
        "Sales grew because repeat customers came back",
        "Results and next steps",
      ],
      2,
      "Writing headlines, from Building the slides",
    ],
    [
      "A chart in the draft shows a number you do not recognise. What now?",
      [
        "Check it against the source document",
        "Keep it, the AI read the file",
        "Round it",
        "Move it to the last slide",
      ],
      0,
      "Checking numbers, from Reviewing before you send",
    ],
    [
      "When is the best time to write the outline?",
      [
        "After the slides look good",
        "Before asking for any slides",
        "While presenting",
        "You do not need one",
      ],
      1,
      "Outline first, from Turning notes into an outline",
    ],
  ] as const
).map(([text, options, right, lookAgain], n) =>
  question(n, text, [...options], [right], lookAgain),
);

/**
 * Trainers write every question themselves (P3.0-07j); nothing is generated. Until then each other
 * quiz has placeholders that say so, one of each kind of D40, so the page can be tried.
 */
function placeholder(n: number, title: string) {
  const text = `Sample question ${n + 1} of "${title}". The trainer writes the real one.`;
  if (n % 5 === 1)
    return question(
      n,
      text,
      ["A right answer", "A wrong answer", "Another right answer"],
      [0, 2],
      null,
      "multiple",
    );
  if (n % 5 === 3) return question(n, text, ["True (right)", "False (wrong)"], [0], null);
  const options = ["A wrong answer", "Another wrong answer", "One more wrong answer"];
  options.splice(n % 4, 0, "The right answer");
  return question(n, text, options, [n % 4], null);
}

export function questionsOf(step: CatalogCourse["syllabus"][number]["steps"][number]) {
  if (step.id === "quiz-decks") return decks;
  return Array.from({ length: step.questions ?? 0 }, (_, n) => placeholder(n, step.title));
}
