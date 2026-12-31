import { getResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffRole } from "@/lib/auth/permissions";

import { handlers } from "../handlers";
import { phase2Handlers } from "./index";
import { callApi, stubStores } from "./test-api";

// P2.6-03: who may call each Phase 2 endpoint, written from "Phase 2 permissions" in
// PLAN-PHASES-2-4.md and not from the code. A new endpoint fails the last test until it is listed.
type Caller = StaffRole | "student";
const CALLERS: Caller[] = ["student", "trainer", "coordinator", "finance", "admin"];

const student: Caller[] = ["student"];
const admin: Caller[] = ["admin"];
const operations: Caller[] = ["coordinator", "admin"];
const trainer: Caller[] = ["trainer"];
const marking: Caller[] = ["trainer", "coordinator", "admin"];
const financeRead: Caller[] = ["finance", "admin"];
const financeOnly: Caller[] = ["finance"];

const rules: [endpoint: string, allowed: Caller[]][] = [
  ["GET /api/v1/certificates/my-certificates", student],
  ["GET /api/v1/me/learning", student],
  ["GET /api/v1/me/learning/certificates", student],
  ["GET /api/v1/me/online-courses", student],
  ["GET /api/v1/me/online-courses/:code", student],
  ["GET /api/v1/me/online-courses/:code/lessons/:id", student],
  ["PUT /api/v1/me/online-courses/:code/lessons/:id/progress", student],
  ["GET /api/v1/me/online-courses/:code/lessons/:id/files/:fileId", student],
  ["GET /api/v1/me/online-courses/:code/quizzes/:id", student],
  ["POST /api/v1/me/online-courses/:code/quizzes/:id/attempts", student],
  ["PUT /api/v1/me/online-courses/:code/quizzes/:id/attempts/:attemptId", student],
  ["POST /api/v1/me/online-courses/:code/quizzes/:id/attempts/:attemptId/submit", student],
  ["POST /api/v1/me/online-courses/:code/order", student],
  ["POST /api/v1/me/learning-pass/order", student],
  ["POST /api/v1/memberships/purchase", student],
  ["POST /api/v1/memberships/renew", student],
  ["POST /api/v1/memberships/cancel", student],

  // A trainer's own list. The others open a batch from the admin pages.
  ["GET /api/v1/trainer/batches", trainer],
  ["GET /api/v1/trainer/batches/:id", trainer],
  ["GET /api/v1/batches/:id/sessions/:sessionId/attendance", marking],
  ["PATCH /api/v1/batches/:id/sessions/:sessionId/attendance", marking],
  ["GET /api/v1/batches/:id/assessments", marking],
  ["PATCH /api/v1/batches/:id/assessments", marking],

  ["GET /api/v1/batches", operations],
  ["GET /api/v1/batches/:id", operations],
  ["PATCH /api/v1/batches/:id", operations],
  ["POST /api/v1/batches/:id/status", operations],
  ["PUT /api/v1/batches/:id/trainers", operations],
  ["POST /api/v1/batches/:id/sessions/generate", operations],
  ["POST /api/v1/batches/:id/sessions", operations],
  ["PATCH /api/v1/batches/:id/sessions/:sessionId", operations],
  ["DELETE /api/v1/batches/:id/sessions/:sessionId", operations],
  ["GET /api/v1/batches/:id/attendance", operations],
  ["GET /api/v1/reports/students/overview", operations],
  ["POST /api/v1/enrollments/:reference/move", operations],

  // A student gets their own list from the same address: the shared addresses test below.
  ["GET /api/v1/payments", [...student, ...financeRead]],
  ["GET /api/v1/payments/:id", financeRead],
  ["POST /api/v1/payments/:id/verify", financeOnly],
  ["POST /api/v1/payments/:id/refunds", financeOnly],
  ["GET /api/v1/reconciliations", financeRead],
  ["POST /api/v1/reconciliations", financeOnly],
  ["GET /api/v1/reconciliations/:id", financeRead],
  ["POST /api/v1/reconciliations/:id/mismatches/:mismatchId/resolve", financeOnly],
  ["GET /api/v1/reports/finance", financeRead],

  ["GET /api/v1/certificates", operations],
  ["GET /api/v1/certificates/candidates", operations],
  ["GET /api/v1/reports/certificates", operations],
  ["POST /api/v1/certificates", admin],
  ["POST /api/v1/certificates/:id/revoke", admin],

  // A trainer's own courses only: studio.test.ts.
  ["GET /api/v1/online-courses", marking],
  ["POST /api/v1/online-courses", admin],
  ["POST /api/v1/online-courses/:code/publish", operations],
  ["POST /api/v1/online-courses/:code/unpublish", operations],
  ["GET /api/v1/online-courses/:code", marking],
  ["PUT /api/v1/online-courses/:code/draft", marking],
  ["PUT /api/v1/online-courses/:code/sale", admin],
  ["POST /api/v1/online-courses/:code/submit", marking],
  ["POST /api/v1/online-courses/:code/videos", marking],
  ["POST /api/v1/online-courses/:code/files", marking],
  ["GET /api/v1/online-courses/:code/files/:fileId", marking],
  ["GET /api/v1/online-courses/:code/results", marking],
  ["GET /api/v1/online-courses/:code/students", marking],
  ["GET /api/v1/online-courses/:code/students/:studentId", marking],
  ["GET /api/v1/reports/learning", operations],
  ["GET /api/v1/reports/online-income", financeRead],
  ["POST /api/v1/online-courses/:code/review", operations],
  ["GET /api/v1/course-access", admin],
  ["POST /api/v1/course-access", admin],
  ["POST /api/v1/course-access/:id/extend", admin],
  ["POST /api/v1/course-access/:id/remove", admin],

  ["GET /api/v1/memberships", [...student, ...admin]],
  ["GET /api/v1/reports/memberships", admin],
  ["POST /api/v1/memberships/:id/extend", admin],
  ["POST /api/v1/memberships/:id/cancel", admin],
  ["POST /api/v1/memberships/:id/resume", admin],
  ["POST /api/v1/memberships/:id/reminder", admin],
  ["GET /api/v1/promotions", admin],
  ["GET /api/v1/promotions/:id", admin],
  ["POST /api/v1/promotions/simulate", admin],
  ["POST /api/v1/promotions", admin],
  ["PATCH /api/v1/promotions/:id", admin],
  ["DELETE /api/v1/promotions/:id", admin],
  ["GET /api/v1/promo-codes", admin],
  ["POST /api/v1/promo-codes/check", admin],
  ["POST /api/v1/promo-codes", admin],
  ["POST /api/v1/promo-codes/:code/:action", admin],
  ["GET /api/v1/group-registrations", admin],
  ["GET /api/v1/group-registrations/:id", admin],
  ["POST /api/v1/group-registrations/:id/reject", admin],
  ["GET /api/v1/trainer-accounts", admin],
  ["POST /api/v1/trainers/:id/invitation", admin],
  ["GET /api/v1/settings", admin],
  ["PATCH /api/v1/settings", admin],
  ["POST /api/v1/subscription-plans/prices", admin],
  ["GET /api/v1/learning-pass-plan", admin],
  ["POST /api/v1/learning-pass-plan/prices", admin],
  ["GET /api/v1/audit-logs", admin],
];

const elsewhere = [
  // Open to visitors. A pay link and a certificate link work only with their random token.
  "GET /api/v1/courses",
  "GET /api/v1/courses/:code",
  "GET /api/v1/subscription-plans",
  "POST /api/v1/pricing/quote",
  "POST /api/v1/group-registrations",
  "GET /api/v1/pay/:payToken",
  "POST /api/v1/payments",
  "POST /api/v1/payments/transfer",
  "POST /api/v1/uploads/payment-proof",
  "GET /api/v1/verify/:token",
  "GET /api/v1/verify/number/:number",
  "POST /api/v1/auth/accept-invitation",
  // Files: the owner or staff. Someone else's address is refused in payments.test.ts and certificates.test.ts.
  "GET /api/v1/payments/:id/documents/:documentId",
  "GET /api/v1/certificates/:number/pdf",
];

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const call = async (as: Caller | null, endpoint: string) => {
  const [method, path] = endpoint.split(" ") as [string, string];
  const url = path.replace(/^\/api\/v1/, "").replace(/:\w+/g, "unknown");
  return (await callApi(as, method, url, method === "GET" ? undefined : {})).status;
};

describe("access to the Phase 2 endpoints", () => {
  it.each(rules)("%s", async (endpoint, allowed) => {
    expect(await call(null, endpoint), "signed out").toBe(401);
    const answers = await Promise.all(
      CALLERS.map(async (caller) => [caller, await call(caller, endpoint)] as const),
    );
    for (const [caller, status] of answers) {
      if (allowed.includes(caller)) expect([401, 403], caller).not.toContain(status);
      else expect(status, caller).toBe(403);
    }
  });

  it("keeps the staff answer of a shared address from everyone else", async () => {
    const keys = async (as: Caller | null, path: string) =>
      Object.keys((await callApi(as, "GET", path)).body);
    expect(await keys("finance", "/payments")).toContain("statusCounts");
    expect(await keys("student", "/payments")).not.toContain("statusCounts");
    expect(await keys("admin", "/memberships")).toContain("memberships");
    expect(await keys("student", "/memberships")).not.toContain("memberships");
    const plan = async (as: Caller | null) =>
      (await callApi<{ plan: object }>(as, "GET", "/subscription-plans")).body.plan;
    expect(await plan("admin")).toHaveProperty("prices");
    for (const caller of [null, ...CALLERS.filter((c) => c !== "admin")])
      expect(await plan(caller), String(caller)).not.toHaveProperty("prices");
  });

  it("asks for a new session before it answers a shared address", async () => {
    for (const path of [
      "events",
      "trainers",
      "courses",
      "payments",
      "memberships",
      "subscription-plans",
    ]) {
      const cookie = "aa_refresh=admin%40example.com";
      const request = new Request(`http://localhost/api/v1/${path}`, { headers: { cookie } });
      expect(
        (await getResponse(handlers, request, { baseUrl: "http://localhost" }))?.status,
        path,
      ).toBe(401);
    }
  });

  it("lists every endpoint", () => {
    const all = phase2Handlers
      .map(({ info }) => ("path" in info ? `${String(info.method)} ${String(info.path)}` : ""))
      .filter((header) => header.includes(" /api/"));
    expect(all.filter((e) => !elsewhere.includes(e) && !rules.some(([r]) => r === e))).toEqual([]);
  });
});
