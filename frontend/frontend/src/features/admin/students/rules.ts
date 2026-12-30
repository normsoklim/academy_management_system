import type { AdminRegistration, AdminStudent, AdminStudentEnrollment } from "@/lib/api/client";

const newestFirst = (a: { enrolledAt: string }, b: { enrolledAt: string }) =>
  Date.parse(b.enrolledAt) - Date.parse(a.enrolledAt);

/**
 * T5.7 mock: builds student records from registrations (one STU- per student, D5). Contact
 * details come from the latest enrollment; `createdAt` is the first one, when the ID was issued.
 */
export function studentsFromRegistrations(registrations: AdminRegistration[]): AdminStudent[] {
  const byId = new Map<string, AdminRegistration[]>();
  for (const r of registrations) byId.set(r.studentId, [...(byId.get(r.studentId) ?? []), r]);
  return [...byId.values()]
    .map((rows) => {
      const sorted = rows.toSorted(newestFirst);
      const { studentId, name, email, phone, organization, position, enrolledAt } = sorted[0];
      return {
        studentId,
        name,
        email,
        phone,
        organization,
        position,
        createdAt: sorted.at(-1)!.enrolledAt,
        lastEnrolledAt: enrolledAt,
        enrollmentCount: rows.length,
      };
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** One student's enrollment history, newest first. */
export const studentEnrollments = (
  registrations: AdminRegistration[],
  studentId: string,
): AdminStudentEnrollment[] =>
  registrations
    .filter((r) => r.studentId === studentId)
    .toSorted(newestFirst)
    .map(({ reference, status, enrolledAt, courseCode, courseTitle, category, startsAt }) => ({
      reference,
      status,
      enrolledAt,
      courseCode,
      courseTitle,
      category,
      startsAt,
    }));
