import { mockStore } from "./store";

/** What an online certificate keeps besides the staff fields. `email` never leaves the mocks. */
export type OnlineSnapshot = {
  /** Null: the certificate of the design, for every sample student who finished that course. */
  email: string | null;
  category: string;
  trainerName: string;
  lessons: number;
  quizzes: number;
};

/** One student who finished an online course (P3.4-07). It stays, also when the course changes. */
export type OnlineCompletion = {
  reference: string;
  studentId: string;
  name: string;
  courseCode: string;
  courseTitle: string;
  completedAt: string;
  online: OnlineSnapshot;
};

const cybersecurity = {
  studentId: "STU-2026-00003",
  name: "SOK Malis",
  courseCode: "IT2601-201",
  courseTitle: "Cybersecurity Basics for Every Employee",
};
const snapshot = { category: "IT", trainerName: "Mr. SOK Vannak", lessons: 6, quizzes: 2 };

export const seedCompletions: OnlineCompletion[] = [
  // Has CERT-2026-00012.
  {
    reference: "CMP-2026-000001",
    ...cybersecurity,
    completedAt: "2026-12-02T09:00:00+07:00",
    online: { email: null, ...snapshot },
  },
  {
    reference: "CMP-2026-000002",
    ...cybersecurity,
    completedAt: "2026-12-24T09:00:00+07:00",
    online: { email: "waiting@example.com", ...snapshot },
  },
];
export const completionStore = mockStore("online-completions", seedCompletions);
