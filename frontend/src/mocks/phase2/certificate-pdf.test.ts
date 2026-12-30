import { expect, it } from "vitest";

import { onlineCertificatePdf } from "./certificate-pdf";

const certificate = {
  number: "CERT-2026-00012",
  studentName: "SOK Malis",
  courseCode: "IT2601-201",
  courseTitle: "Cybersecurity Basics (Part 1)",
  completedAt: "2026-12-01T18:00:00Z",
  issuedAt: "2026-12-03T03:00:00Z",
  revoked: false,
  verificationUrl: "http://localhost/verify/demo",
  online: {
    email: "student@example.com",
    category: "IT" as const,
    trainerName: "Mr. SOK Vannak",
    lessons: 6,
    quizzes: 2,
  },
};
/** The text on the page, in order. */
const textOf = (body: string) =>
  [...body.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)]
    .map((m) => m[1].replace(/\\(.)/g, "$1"))
    .join(" ");

it("says what an online certificate must say", () => {
  const body = onlineCertificatePdf(certificate);
  const text = textOf(body);
  for (const part of [
    "SOK Malis",
    "Certificate of completion, online course",
    "finished all 6 lessons and passed both quizzes in the online course Cybersecurity Basics (Part 1) (IT2601-201), taught by Mr. SOK Vannak.",
    // Cambodia time, where it was already the next day.
    "Finished 2 December 2026",
    "Issued 3 December 2026",
    "CERT-2026-00012",
    "Not a real certificate",
  ])
    expect(text).toContain(part);
  expect(text).not.toMatch(/REVOKED|student@example\.com/);
  expect(textOf(onlineCertificatePdf({ ...certificate, revoked: true }))).toContain("REVOKED");
});

it("counts one lesson and one quiz in plain words", () => {
  const online = { ...certificate.online, lessons: 1, quizzes: 1 };
  expect(textOf(onlineCertificatePdf({ ...certificate, online }))).toContain(
    "finished the lesson and passed the quiz in",
  );
});
