import type { OnlineCourse } from "./api";

// shortcut: temporary course data for the mocks and the public catalog until the API is ready (T3.8).
// The online courses of the LMS design. AI and TAX have the lessons of the design; the rest are made up.
type Step = Pick<
  OnlineCourse["syllabus"][number]["steps"][number],
  "id" | "kind" | "title" | "durationSeconds" | "questions"
>;
export type CatalogCourse = Pick<
  OnlineCourse,
  | "code"
  | "title"
  | "category"
  | "trainer"
  | "priceCents"
  | "passEligible"
  | "description"
  | "level"
  | "language"
  | "captions"
  | "materials"
  | "accessPeriod"
> & {
  syllabus: { title: string; steps: Step[] }[];
  /** YYYY-MM-DD. Only courses made by the Administrator have it. */
  createdAt?: string;
};

const lesson = (title: string, minutes: number, seconds = 0): Step => ({
  id: title
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-"),
  kind: "lesson",
  title,
  durationSeconds: minutes * 60 + seconds,
  questions: null,
});
const quiz = (id: string, title: string, questions = 5): Step => ({
  id,
  kind: "quiz",
  title,
  durationSeconds: 0,
  questions,
});
const finalQuiz = quiz("final-quiz", "Final quiz", 10);

const shared = {
  level: "intermediate",
  language: "km",
  captions: ["en"],
  accessPeriod: { count: 6, unit: "month" },
} satisfies Partial<CatalogCourse>;

export const catalog: CatalogCourse[] = [
  {
    ...shared,
    code: "AI2601-201",
    title: "Practical AI for Everyday Work",
    category: "AI",
    trainer: { id: "TRN-2026-00001", name: "Dr. KEO Dara" },
    description:
      "Write clear prompts, check what AI gives you, and turn long documents into work you can send.",
    materials: "Prompt templates to download",
    priceCents: 2400,
    passEligible: false,
    syllabus: [
      {
        title: "More effective prompting",
        steps: [
          lesson("What AI can and can't do", 8, 10),
          lesson("Writing a clear prompt", 12, 24),
          lesson("Fixing weak answers", 10, 5),
          quiz("quiz-prompting", "Quiz: prompting"),
        ],
      },
      {
        title: "Research with AI summaries",
        steps: [
          lesson("Loading your documents", 9, 40),
          lesson("Comparing sources", 13, 15),
          lesson("Checking the answers", 11, 30),
          quiz("quiz-research", "Quiz: research"),
        ],
      },
      {
        title: "From document to deck",
        steps: [
          lesson("Turning notes into an outline", 10, 50),
          lesson("Building the slides", 15, 20),
          lesson("Reviewing before you send", 8, 45),
          quiz("quiz-decks", "Quiz: decks"),
        ],
      },
      {
        title: "Feedback with forms and data",
        steps: [
          lesson("Collecting responses", 12, 10),
          lesson("Sorting and summarising", 14),
          lesson("Reporting the result", 9, 35),
          finalQuiz,
        ],
      },
    ],
  },
  {
    ...shared,
    code: "LAW2601-201",
    title: "Contract Basics for SMEs",
    category: "LAW",
    trainer: { id: "TRN-2026-00002", name: "Mr. CHAN Rithy" },
    description:
      "Read a contract with confidence, spot the clauses that cost money, and know when to ask a lawyer.",
    materials: "Contract checklist to download",
    priceCents: 1800,
    passEligible: true,
    syllabus: [
      {
        title: "What a contract does",
        steps: [
          lesson("What makes a contract", 10, 20),
          lesson("Who can sign", 11, 40),
          quiz("quiz-contract-basics", "Quiz: contract basics"),
        ],
      },
      {
        title: "Clauses that matter",
        steps: [
          lesson("Price and payment terms", 13),
          lesson("Delays and penalties", 12, 40),
          lesson("Ending a contract", 12, 20),
          quiz("quiz-clauses", "Quiz: clauses"),
        ],
      },
      {
        title: "Before you sign",
        steps: [
          lesson("Reading the draft", 13, 20),
          lesson("Asking for changes", 11, 40),
          finalQuiz,
        ],
      },
    ],
  },
  {
    ...shared,
    code: "TAX2601-101",
    title: "Tax Compliance Fundamentals for SMEs",
    category: "TAX",
    level: "preliminary",
    trainer: { id: null, name: "Academy tax team" },
    description:
      "Know which filings your business owes each month, keep the records an auditor asks for, and file without last-minute stress.",
    materials: "Filing calendar and record checklist to download",
    priceCents: 2200,
    passEligible: false,
    syllabus: [
      {
        title: "What you owe, and when",
        steps: [
          lesson("The taxes most SMEs pay", 9, 20),
          lesson("Your monthly filing calendar", 12, 5),
          lesson("Which rules apply to your size", 9, 35),
          quiz("quiz-monthly-filing", "Quiz: monthly filing"),
        ],
      },
      {
        title: "Records that hold up",
        steps: [
          lesson("Invoices, receipts and payroll files", 14, 10),
          lesson("Setting up a simple folder system", 12, 50),
          quiz("quiz-record-keeping", "Quiz: record keeping"),
        ],
      },
      {
        title: "Filing without mistakes",
        steps: [
          lesson("Preparing the return", 13, 40),
          lesson("Common errors and how to fix them", 11, 30),
          lesson("Paying and keeping proof", 12, 50),
          quiz("quiz-filing", "Quiz: filing"),
        ],
      },
      {
        title: "When the tax office calls",
        steps: [lesson("Answering a request for documents", 14), finalQuiz],
      },
    ],
  },
  {
    ...shared,
    code: "HR2601-201",
    title: "People & Culture Foundations",
    category: "HR",
    trainer: { id: "TRN-2026-00003", name: "Ms. LIM Sopheap" },
    description:
      "Hire fairly, help new people settle in, and build habits that make a team want to stay.",
    materials: "Job post and onboarding templates to download",
    priceCents: 1800,
    passEligible: true,
    syllabus: [
      {
        title: "Hiring",
        steps: [
          lesson("Planning a role", 10),
          lesson("Setting a fair salary", 10),
          lesson("Writing a fair job post", 9),
          quiz("quiz-hiring", "Quiz: hiring"),
        ],
      },
      {
        title: "Onboarding",
        steps: [
          lesson("Before the first day", 12),
          lesson("The first week", 11, 40),
          lesson("The first three months", 11, 20),
          quiz("quiz-onboarding", "Quiz: onboarding"),
        ],
      },
      {
        title: "Culture",
        steps: [
          lesson("Giving useful feedback", 13, 20),
          lesson("Handling conflict", 12, 40),
          finalQuiz,
        ],
      },
    ],
  },
  {
    ...shared,
    code: "IT2601-201",
    title: "Cybersecurity Basics for Every Employee",
    category: "IT",
    trainer: { id: "TRN-2026-00004", name: "Mr. SOK Vannak" },
    description:
      "Protect your accounts, recognise a fake message, and know what to do when something looks wrong.",
    materials: "Security checklist to download",
    priceCents: 1500,
    passEligible: true,
    syllabus: [
      {
        title: "Passwords",
        steps: [
          lesson("Strong passwords", 8),
          lesson("Using a password manager", 10, 20),
          lesson("Two-step login", 9, 20),
        ],
      },
      {
        title: "Phishing",
        steps: [
          lesson("Spotting a fake message", 10, 40),
          lesson("What to do after a click", 10),
          quiz("quiz-phishing", "Quiz: phishing"),
        ],
      },
      { title: "Devices", steps: [lesson("Keeping devices safe", 9, 40), finalQuiz] },
    ],
  },
  {
    ...shared,
    code: "BUS2601-201",
    title: "Business Management Essentials",
    category: "BUS",
    trainer: { id: null, name: "Academy business team" },
    description:
      "Set a clear plan, lead a small team, and read the numbers that show how the business is doing.",
    materials: "One-page plan and budget sheet to download",
    priceCents: 2400,
    passEligible: true,
    syllabus: [
      {
        title: "Planning",
        steps: [
          lesson("A one-page plan", 11, 40),
          lesson("Choosing what to do first", 12, 40),
          lesson("Setting targets", 12, 20),
          quiz("quiz-planning", "Quiz: planning"),
        ],
      },
      {
        title: "People",
        steps: [
          lesson("Sharing out the work", 13, 20),
          lesson("Running a short meeting", 12),
          quiz("quiz-people", "Quiz: people"),
        ],
      },
      {
        title: "Money",
        steps: [
          lesson("Reading a cash flow", 13),
          lesson("Setting a price", 12, 40),
          lesson("Keeping a budget", 12, 20),
          quiz("quiz-money", "Quiz: money"),
        ],
      },
      {
        title: "Growth",
        steps: [lesson("Finding new customers", 12, 40), lesson("When to hire", 12, 20), finalQuiz],
      },
    ],
  },
];

/** What the public catalog shows of an online course. */
export type VideoCourse = Omit<CatalogCourse, "syllabus" | "priceCents" | "createdAt"> & {
  mode: "online_video";
  /** USD, as `fee` of the scheduled courses. */
  fee: number;
  lessons: number;
  durationSeconds: number;
  createdAt: string;
};

/** Field by field: the mocks pass a course that also holds the right answers of its quizzes. */
export function videoOf(course: CatalogCourse): VideoCourse {
  const lessons = course.syllabus.flatMap((m) => m.steps).filter((s) => s.kind === "lesson");
  return {
    code: course.code,
    title: course.title,
    category: course.category,
    trainer: course.trainer,
    passEligible: course.passEligible,
    description: course.description,
    level: course.level,
    language: course.language,
    captions: course.captions,
    materials: course.materials,
    accessPeriod: course.accessPeriod,
    mode: "online_video",
    fee: course.priceCents / 100,
    lessons: lessons.length,
    durationSeconds: lessons.reduce((sum, s) => sum + s.durationSeconds, 0),
    createdAt: course.createdAt ?? "2026-11-15",
  };
}

export const videoCourses = catalog.map(videoOf);
