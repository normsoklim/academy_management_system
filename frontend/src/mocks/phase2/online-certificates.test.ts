import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { AdminCertificate, CertificateCandidate } from "@/features/admin/certificates/api";
import type { StudioCourseDetail } from "@/features/admin/online-courses/api";
import type { LearningCertificates, MyLearning, OnlineQuiz } from "@/features/learning/api";
import { freeLesson } from "@/features/admin/online-courses/editor/draft";
import { catalog } from "@/features/learning/data";

import { questionsOf } from "./quiz-questions";
import { auditStore } from "./store";
import { completionStore } from "./lms-certificates";
import { callApi, stubStores } from "./test-api";

// P3.4-07: a finished online course becomes a certificate.
const flags = vi.hoisted(() => ({ lms: true }));
vi.mock("@/lib/features", async (original) => {
  const { features } = await original<typeof import("@/lib/features")>();
  return {
    features: new Proxy(features, { get: (f, k) => (k === "lms" ? flags.lms : f[k as "lms"]) }),
  };
});

beforeEach(() => {
  flags.lms = true;
  stubStores();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T03:00:00Z") });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const ai = catalog.find((c) => c.code === "AI2601-201")!;
const law = catalog.find((c) => c.code === "LAW2601-201")!;
type Course = typeof ai;
const pathOf = (course: Course) => `/me/online-courses/${course.code}`;
const student = <T = OnlineQuiz>(method: string, path: string, body?: object, name = "student") =>
  callApi<T>("student", method, path, body, {
    cookie: `aa_access=1; aa_refresh=${name}%40example.com`,
  });
const ready = async () =>
  (
    await callApi<{ candidates: CertificateCandidate[] }>(
      "admin",
      "GET",
      "/certificates/candidates?eligible=true&pageSize=100",
    )
  ).body.candidates.filter((c) => c.kind === "online");
const issue = (references: string[], as: "admin" | "coordinator" = "admin") =>
  callApi<{ certificates: AdminCertificate[]; code?: string }>(as, "POST", "/certificates", {
    references,
  });
const mine = async (name?: string) =>
  (await student<LearningCertificates>("GET", "/me/learning/certificates", undefined, name)).body;

async function passQuiz(course: Course, id: string) {
  const path = `${pathOf(course)}/quizzes/${id}`;
  const { attempt } = (await student("POST", `${path}/attempts`)).body;
  const step = course.syllabus.flatMap((m) => m.steps).find((s) => s.id === id)!;
  const answers = Object.fromEntries(questionsOf(step).map((q) => [q.id, q.right]));
  return student("POST", `${path}/attempts/${attempt!.id}/submit`, { answers });
}
/** `done` steps of the design are finished already. */
async function finish(course: Course, done: number) {
  for (const step of course.syllabus.flatMap((m) => m.steps).slice(done)) {
    if (step.kind === "quiz") {
      await passQuiz(course, step.id);
      continue;
    }
    const path = `${pathOf(course)}/lessons/${step.id}`;
    await student("GET", path);
    vi.setSystemTime(Date.now() + step.durationSeconds * 1000);
    await student("PUT", `${path}/progress`, {
      positionSeconds: step.durationSeconds,
      played: [[0, step.durationSeconds]],
    });
  }
}

it("puts a finished course in the approval list, and issues a certificate that verifies", async () => {
  expect((await ready()).map((c) => c.reference)).toEqual(["CMP-2026-000002"]);
  await finish(ai, 9);
  const [added, ...rest] = await ready();
  expect(rest).toHaveLength(1);
  expect(added).toMatchObject({
    reference: "CMP-2026-000003",
    courseCode: ai.code,
    endsAt: null,
    attendanceRate: null,
  });
  expect(JSON.stringify(added)).not.toContain("@");
  const status = async () =>
    (await student<MyLearning>("GET", "/me/learning")).body.courses.find((c) => c.code === ai.code)!
      .certificate.status;
  expect(await status()).toBe("awaiting_approval");

  expect((await issue([added!.reference], "coordinator")).status).toBe(403);
  // Together with a batch student, from the same numbers.
  const { status: created, body } = await issue([added!.reference, "ENR-2026-900036"]);
  expect(created).toBe(201);
  expect(await status()).toBe("issued");
  expect(body.certificates.map((c) => [c.number, c.kind])).toEqual([
    ["CERT-2026-00039", "online"],
    ["CERT-2026-00040", "batch"],
  ]);
  expect(JSON.stringify(body)).not.toMatch(/token|@/);
  expect((await issue([added!.reference])).body.code).toBe("already_issued");
  expect(await ready()).toHaveLength(1);

  const { certificates, next } = await mine();
  expect(certificates[0]).toMatchObject({
    number: "CERT-2026-00039",
    courseCode: ai.code,
    completedAt: added!.completedAt,
    status: "valid",
  });
  expect(next).toMatchObject({ code: "HR2601-201", certificate: { approval: true } });
  const link = certificates[0]!.verificationUrl.replace("http://localhost", "");
  expect(
    (await callApi<{ certificate: object }>(null, "GET", link)).body.certificate,
  ).toMatchObject({ status: "valid", courseCode: ai.code });
  const pdf = (name?: string) =>
    student("GET", "/certificates/CERT-2026-00039/pdf", undefined, name);
  expect((await pdf()).status).toBe(200);
  expect((await pdf("empty")).status).toBe(404);
}, 30_000);

it("lets an Administrator revoke one and issue it again with a new number", async () => {
  const [waiting] = await ready();
  const first = (await issue([waiting!.reference])).body.certificates[0]!;
  const own = async () => (await mine("waiting")).certificates.map((c) => [c.number, c.status]);
  expect(await own()).toEqual([[first.number, "valid"]]);
  await callApi("admin", "POST", `/certificates/${first.number}/revoke`, { reason: "Name" });
  expect(await own()).toEqual([[first.number, "revoked"]]);
  expect((await ready()).map((c) => c.reference)).toEqual([waiting!.reference]);
  await issue([waiting!.reference]);
  expect(await own()).toEqual([
    ["CERT-2026-00040", "valid"],
    [first.number, "revoked"],
  ]);
});

it("issues by itself when the course does not ask for approval", async () => {
  const path = `/online-courses/${law.code}`;
  const { course } = (await callApi<{ course: StudioCourseDetail }>("admin", "GET", path)).body;
  const saved = await callApi<{ course: StudioCourseDetail }>("admin", "PUT", `${path}/draft`, {
    version: course.version,
    modules: course.modules,
    quizzes: course.quizzes,
    rules: { ...course.rules, approveCertificates: false },
    freeLessonId: freeLesson(course)!.id,
  });
  const { version } = saved.body.course;
  await callApi("admin", "POST", `${path}/submit`, { version, note: "No approval" });
  const review = { version, decision: "approve" };
  expect((await callApi("admin", "POST", `${path}/review`, review)).status).toBe(200);

  await finish(law, 0);
  expect((await ready()).map((c) => c.reference)).toEqual(["CMP-2026-000002"]);
  expect((await mine()).certificates[0]).toMatchObject({ courseCode: law.code, status: "valid" });
  expect((await auditStore.read())[0]).toMatchObject({ action: "certificate.issued", actor: null });
}, 30_000);

it("shows staff nothing of the online courses with the LMS off", async () => {
  flags.lms = false;
  expect(await ready()).toEqual([]);
  expect((await issue(["CMP-2026-000002"])).body.code).toBe("not_eligible");
  const list = await callApi<{ certificates: AdminCertificate[] }>(
    "admin",
    "GET",
    "/certificates?pageSize=100",
  );
  expect(list.body.certificates.every((c) => c.kind === "batch")).toBe(true);
});

it("still issues when an order is past its last day to pay", async () => {
  const { payToken } = (
    await student<{ payToken: string }>(
      "POST",
      "/me/online-courses/TAX2601-101/order",
      undefined,
      "empty",
    )
  ).body;
  expect(payToken).toBeTruthy();
  vi.setSystemTime(Date.now() + 5 * 86_400_000);
  expect((await issue(["CMP-2026-000002"])).status).toBe(201);
}, 10_000);

it("never gives a number twice or loses a change when several happen at once", async () => {
  const answers = await Promise.all([
    issue(["CMP-2026-000002"]),
    issue(["ENR-2026-900036"]),
    issue(["ENR-2026-900036"]),
    callApi("admin", "POST", "/certificates/CERT-2026-00038/revoke", { reason: "Name" }),
  ]);
  expect(answers.map((a) => a.status).sort()).toEqual([200, 201, 201, 409]);
  const { certificates } = (
    await callApi<{ certificates: AdminCertificate[] }>(
      "admin",
      "GET",
      "/certificates?pageSize=100",
    )
  ).body;
  expect(new Set(certificates.map((c) => c.number)).size).toBe(certificates.length);
  expect(certificates.slice(0, 2).map((c) => c.number)).toEqual([
    "CERT-2026-00040",
    "CERT-2026-00039",
  ]);
  expect(certificates.find((c) => c.number === "CERT-2026-00038")!.status).toBe("revoked");
});

it("records the finished course when the student hands in again after a failure", async () => {
  const write = vi.spyOn(completionStore, "write").mockRejectedValueOnce(new Error("offline"));
  await expect(finish(ai, 9)).rejects.toThrow("offline");
  expect(await ready()).toHaveLength(1);
  const path = `${pathOf(ai)}/quizzes/final-quiz`;
  const { result } = (await student("GET", path)).body;
  const step = ai.syllabus.flatMap((m) => m.steps).at(-1)!;
  const answers = Object.fromEntries(questionsOf(step).map((q) => [q.id, q.right]));
  const again = () => student("POST", `${path}/attempts/${result!.attemptId}/submit`, { answers });
  await again();
  await again();
  const [added, ...rest] = await ready();
  expect(rest).toHaveLength(1);
  expect(added).toMatchObject({ courseCode: ai.code, completedAt: result!.submittedAt });
  write.mockRestore();
}, 30_000);

it("neither finishes a course nor takes a certificate away when steps are removed or added", async () => {
  const path = `/online-courses/${law.code}`;
  type Answer = { course: StudioCourseDetail };
  const publish = async (change: (course: StudioCourseDetail) => void) => {
    const { course } = (await callApi<Answer>("admin", "GET", path)).body;
    change(course);
    const saved = await callApi<Answer>("admin", "PUT", `${path}/draft`, {
      version: course.version,
      modules: course.modules,
      quizzes: course.quizzes,
      rules: course.rules,
      freeLessonId: freeLesson(course)!.id,
    });
    const { version } = saved.body.course;
    await callApi("admin", "POST", `${path}/submit`, { version, note: "Steps" });
    const done = await callApi("admin", "POST", `${path}/review`, { version, decision: "approve" });
    expect(done.status).toBe(200);
  };
  const progress = async () =>
    (await student<MyLearning>("GET", "/me/learning")).body.courses.find(
      (c) => c.code === law.code,
    )!;

  // Everything still open is removed, except the final quiz.
  await publish((course) => {
    course.modules.forEach((m) => (m.steps = m.steps.filter((s) => s.final || s.free)));
    course.modules = course.modules.filter((m) => m.steps.length);
    const left = course.modules.flatMap((m) => m.steps.map((s) => s.id));
    course.quizzes = Object.fromEntries(
      Object.entries(course.quizzes).filter(([id]) => left.includes(id)),
    );
  });
  const free = law.syllabus[0]!.steps[0]!;
  if (free.kind === "quiz") throw new Error("the first step is a lesson");
  await student("GET", `${pathOf(law)}/lessons/${free.id}`);
  vi.setSystemTime(Date.now() + free.durationSeconds * 1000);
  await student("PUT", `${pathOf(law)}/lessons/${free.id}/progress`, {
    positionSeconds: 0,
    played: [[0, free.durationSeconds]],
  });
  expect(await progress()).toMatchObject({ completedAt: null, locked: null });
  expect(await ready()).toHaveLength(1);

  await passQuiz(law, law.syllabus.at(-1)!.steps.at(-1)!.id);
  const finished = await progress();
  expect(finished.completedAt).not.toBeNull();
  expect(await ready()).toHaveLength(2);

  await publish((course) => {
    course.modules[0]!.steps.push({ ...course.modules[0]!.steps[0]!, id: "new-q", title: "More" });
    course.quizzes["new-q"] = Object.values(course.quizzes)[0]!.slice(0, 1);
  });
  const after = await progress();
  expect(after.completedAt).toBe(finished.completedAt);
  expect(after.certificate.status).toBe(finished.certificate.status);
  expect(await ready()).toHaveLength(2);
});
