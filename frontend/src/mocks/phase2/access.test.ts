import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { StaffRole } from "@/lib/auth/permissions";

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
  ["GET /api/certificates/my-certificates", student],
  ["GET /api/me/learning", student],
  ["GET /api/me/learning/certificates", student],
  ["GET /api/me/online-courses", student],
  ["GET /api/me/online-courses/:code", student],
  ["GET /api/me/online-courses/:code/lessons/:id", student],
  ["PUT /api/me/online-courses/:code/lessons/:id/progress", student],
  ["GET /api/me/online-courses/:code/lessons/:id/files/:fileId", student],
  ["GET /api/me/online-courses/:code/quizzes/:id", student],
  ["POST /api/me/online-courses/:code/quizzes/:id/attempts", student],
  ["PUT /api/me/online-courses/:code/quizzes/:id/attempts/:attemptId", student],
  ["POST /api/me/online-courses/:code/quizzes/:id/attempts/:attemptId/submit", student],
  ["POST /api/me/online-courses/:code/order", student],
  ["POST /api/me/learning-pass/order", student],
  ["GET /api/memberships", student],
  ["POST /api/memberships", student],
  ["POST /api/memberships/renew", student],
  ["POST /api/memberships/cancel", student],
  ["GET /api/payments", student],

  // A trainer's own list. The others open a batch from the admin pages.
  ["GET /api/trainer/batches", trainer],
  ["GET /api/trainer/batches/:id", trainer],
  ["GET /api/batches/:id/sessions/:sessionId/attendance", marking],
  ["PATCH /api/batches/:id/sessions/:sessionId/attendance", marking],
  ["GET /api/batches/:id/assessments", marking],
  ["PATCH /api/batches/:id/assessments", marking],

  ["GET /api/batches", operations],
  ["GET /api/batches/:id", operations],
  ["PATCH /api/batches/:id", operations],
  ["POST /api/batches/:id/status", operations],
  ["PUT /api/batches/:id/trainers", operations],
  ["POST /api/batches/:id/sessions/generate", operations],
  ["POST /api/batches/:id/sessions", operations],
  ["PATCH /api/batches/:id/sessions/:sessionId", operations],
  ["DELETE /api/batches/:id/sessions/:sessionId", operations],
  ["GET /api/batches/:id/attendance", operations],
  ["GET /api/reports/students/overview", operations],
  ["POST /api/enrollments/:reference/move", operations],

  ["GET /api/payments", financeRead],
  ["GET /api/payments/:id", financeRead],
  ["POST /api/payments/:id/verify", financeOnly],
  ["POST /api/payments/:id/refunds", financeOnly],
  ["GET /api/reconciliations", financeRead],
  ["POST /api/reconciliations", financeOnly],
  ["GET /api/reconciliations/:id", financeRead],
  ["POST /api/reconciliations/:id/mismatches/:mismatchId/resolve", financeOnly],
  ["GET /api/reports/finance", financeRead],

  ["GET /api/certificates", operations],
  ["GET /api/certificates/candidates", operations],
  ["GET /api/reports/certificates", operations],
  ["POST /api/certificates", admin],
  ["POST /api/certificates/:id/revoke", admin],

  // A trainer's own courses only: studio.test.ts.
  ["GET /api/online-courses", marking],
  ["GET /api/online-courses/:code", marking],
  ["PUT /api/online-courses/:code/draft", marking],
  ["POST /api/online-courses/:code/submit", marking],
  ["POST /api/online-courses/:code/videos", marking],
  ["POST /api/online-courses/:code/files", marking],
  ["GET /api/online-courses/:code/files/:fileId", marking],
  ["GET /api/online-courses/:code/results", marking],
  ["POST /api/online-courses/:code/review", operations],
  ["GET /api/course-access", admin],
  ["POST /api/course-access", admin],
  ["POST /api/course-access/:id/extend", admin],
  ["POST /api/course-access/:id/remove", admin],

  ["GET /api/memberships", admin],
  ["GET /api/reports/memberships", admin],
  ["POST /api/memberships/:id/extend", admin],
  ["POST /api/memberships/:id/cancel", admin],
  ["POST /api/memberships/:id/resume", admin],
  ["POST /api/memberships/:id/reminder", admin],
  ["GET /api/promotions", admin],
  ["GET /api/promotions/:id", admin],
  ["POST /api/promotions/simulate", admin],
  ["POST /api/promotions", admin],
  ["PATCH /api/promotions/:id", admin],
  ["DELETE /api/promotions/:id", admin],
  ["GET /api/promo-codes", admin],
  ["POST /api/promo-codes/check", admin],
  ["POST /api/promo-codes", admin],
  ["POST /api/promo-codes/:code/:action", admin],
  ["GET /api/group-registrations", admin],
  ["GET /api/group-registrations/:id", admin],
  ["POST /api/group-registrations/:id/reject", admin],
  ["GET /api/trainer-accounts", admin],
  ["POST /api/trainers/:id/invitation", admin],
  ["GET /api/settings", admin],
  ["PATCH /api/settings", admin],
  ["GET /api/subscription-plans", admin],
  ["POST /api/subscription-plans/prices", admin],
  ["GET /api/audit-logs", admin],
];

const elsewhere = [
  // Open to visitors. A pay link and a certificate link work only with their random token.
  "GET /api/courses",
  "GET /api/courses/:code",
  "GET /api/subscription-plans",
  "POST /api/pricing/quote",
  "POST /api/group-registrations",
  "GET /api/pay/:payToken",
  "POST /api/payments",
  "POST /api/payments/transfer",
  "POST /api/uploads/payment-proof",
  "GET /api/verify/:token",
  "GET /api/verify/number/:number",
  "POST /api/auth/accept-invitation",
  // Files: the owner or staff. Someone else's address is refused in payments.test.ts and certificates.test.ts.
  "GET /api/payments/:id/documents/:documentId",
  "GET /api/certificates/:number/pdf",
];

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const call = async (as: Caller | null, endpoint: string) => {
  const [method, path] = endpoint.split(" ") as [string, string];
  const url = path.replace(/^\/api/, "").replace(/:\w+/g, "unknown");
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

  it("lists every endpoint", () => {
    const all = phase2Handlers
      .map(({ info }) => ("path" in info ? `${String(info.method)} ${String(info.path)}` : ""))
      .filter((header) => header.includes(" /api/"));
    expect(all.filter((e) => !elsewhere.includes(e) && !rules.some(([r]) => r === e))).toEqual([]);
  });
});
