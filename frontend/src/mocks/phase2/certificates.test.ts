import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  AdminCertificate,
  CertificateCandidate,
  CertificateReport,
} from "@/features/admin/certificates/api";

import { seedTrainerBatches, trainerStore } from "./batches-store";
import { isEligibleForCertificate } from "./certificates";
import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

const eligible = "ENR-2026-900036";
const notEligible = "ENR-2026-900048";
const issue = (references: string[], as: "admin" | "coordinator" = "admin") =>
  callApi<{ certificates: AdminCertificate[]; code?: string; references?: string[] }>(
    as,
    "POST",
    "/certificates",
    { references },
  );
const revoke = (number: string, reason = "Wrong name") =>
  callApi<{ certificate: AdminCertificate; code?: string; errors?: object }>(
    "admin",
    "POST",
    `/certificates/${number}/revoke`,
    { reason },
  );
const candidates = async () =>
  (
    await callApi<{ candidates: CertificateCandidate[] }>(
      "admin",
      "GET",
      "/certificates/candidates",
    )
  ).body.candidates.map((c) => c.reference);

describe("certificate mocks", () => {
  it.each([
    [null, 401, 401, 401],
    ["student", 403, 403, 404],
    ["trainer", 403, 403, 403],
    ["finance", 403, 403, 403],
    ["coordinator", 200, 403, 200],
  ] as const)("limits %s", async (role, read, write, file) => {
    for (const path of ["/certificates", "/certificates/candidates"])
      expect((await callApi(role, "GET", path)).status).toBe(read);
    expect((await callApi(role, "GET", "/reports/certificates")).status).toBe(read);
    const body = { references: [eligible] };
    expect((await callApi(role, "POST", "/certificates", body)).status).toBe(write);
    const revokePath = "/certificates/CERT-2026-00029/revoke";
    expect((await callApi(role, "POST", revokePath, { reason: "x" })).status).toBe(write);
    // CERT-2026-00038 belongs to another student than the signed-in one.
    expect((await callApi(role, "GET", "/certificates/CERT-2026-00038/pdf")).status).toBe(file);
  });

  it("gives a student their own PDF", async () => {
    expect((await callApi("student", "GET", "/certificates/CERT-2026-00029/pdf")).status).toBe(200);
  });

  it("refuses a student their revoked PDF", async () => {
    await revoke("CERT-2026-00029");
    expect((await callApi("student", "GET", "/certificates/CERT-2026-00029/pdf")).status).toBe(409);
  });

  it("seeds four ready people and the next number after 38", async () => {
    const ready = await callApi<{ total: number }>(
      "admin",
      "GET",
      "/certificates/candidates?eligible=true",
    );
    expect(ready.body.total).toBe(4);
    expect((await issue([eligible])).body.certificates[0].number).toBe("CERT-2026-00039");
  });

  it("issues once, all or none, with the next number", async () => {
    expect((await issue([eligible, notEligible])).body).toMatchObject({
      code: "not_eligible",
      references: [notEligible],
    });
    expect((await issue([])).status).toBe(400);
    expect((await issue([eligible, eligible])).status).toBe(400);
    const done = await issue([eligible]);
    expect(done.status).toBe(201);
    expect(done.body.certificates[0].number).toMatch(/^CERT-\d{4}-\d{5}$/);
    expect(JSON.stringify(done.body)).not.toMatch(/token|email|phone/i);
    expect((await issue([eligible])).body.code).toBe("already_issued");
    expect(await candidates()).not.toContain(eligible);
    expect((await auditStore.read())[0]).toMatchObject({ action: "certificate.issued" });
  });

  it("revokes for good and never reuses a number", async () => {
    const [first] = (await issue([eligible])).body.certificates;
    expect((await revoke(first.number, "  ")).body.errors).toEqual({ reason: "reasonRequired" });
    expect((await revoke(first.number, "x".repeat(501))).body.errors).toEqual({
      reason: "reasonTooLong",
    });
    expect((await revoke("CERT-2026-99999")).status).toBe(404);
    expect((await revoke(first.number)).body.certificate.status).toBe("revoked");
    expect((await revoke(first.number)).body.code).toBe("invalid_status");
    // Staff keep the file; the student test below is refused.
    expect((await callApi("admin", "GET", `/certificates/${first.number}/pdf`)).status).toBe(200);
    expect(await candidates()).toContain(eligible);
    const [second] = (await issue([eligible])).body.certificates;
    expect(second.number > first.number).toBe(true);
  });

  it("filters the list and reports by period", async () => {
    const list = await callApi<{ total: number; statusCounts: object }>(
      "admin",
      "GET",
      "/certificates?status=revoked&from=2026-12-21&to=2026-12-21",
    );
    expect(list.body).toMatchObject({ total: 1, statusCounts: { valid: 6, revoked: 1 } });
    const report = await callApi<CertificateReport>(
      "admin",
      "GET",
      "/reports/certificates?from=2026-12-01&to=2026-12-31",
    );
    expect(report.body.summary).toEqual({
      issued: 7,
      revoked: 1,
      lookupsByToken: 112,
      lookupsByNumber: 9,
      // 11 sample people and the 2 of AI2601-101, one of them without a result. AI2602-101
      // ended too, but nobody marked it completed.
      completedBatchEnrollments: 13,
      eligibleEnrollments: 11,
    });
    const law = await callApi<{ summary: object }>(
      "admin",
      "GET",
      "/reports/certificates?category=LAW",
    );
    expect(law.body.summary).toMatchObject({ completedBatchEnrollments: 0 });
  });
});

const verify = <T = Record<string, unknown>>(path: string) =>
  callApi<T>(null, "GET", `/verify/${path}`);
type Mine = { certificates: { number: string; verificationUrl: string }[]; total: number };
const mine = () => callApi<Mine>("student", "GET", "/certificates/my-certificates");

describe("eligibility", () => {
  const base = {
    completed: true,
    sessions: 5,
    attended: 4,
    unmarked: 0,
    rules: { minAttendance: 80, assessment: "none", passMark: null },
    result: null,
  } as const;
  const passFail = { ...base.rules, assessment: "pass_fail" } as const;
  const score = { minAttendance: 80, assessment: "score", passMark: 60 } as const;

  it.each([
    ["exactly 80%", {}, []],
    ["one session short", { attended: 3 }, ["attendance_below_minimum"]],
    [
      "just under, before rounding",
      { sessions: 2001, attended: 1600 },
      ["attendance_below_minimum"],
    ],
    ["not completed", { completed: false }, ["batch_not_completed"]],
    ["no sessions", { sessions: 0, attended: 0 }, ["no_sessions"]],
    ["unmarked", { unmarked: 1 }, ["attendance_unmarked"]],
    ["no result", { rules: passFail }, ["assessment_missing"]],
    ["failed", { rules: passFail, result: { score: null, passed: false } }, ["assessment_failed"]],
    ["on the pass mark", { rules: score, result: { score: 60, passed: true } }, []],
    [
      "below the pass mark",
      { rules: score, result: { score: 59, passed: true } },
      ["assessment_failed"],
    ],
    ["no score", { rules: score, result: { score: null, passed: true } }, ["assessment_missing"]],
  ] as const)("%s", (_, change, reasons) => {
    expect(isEligibleForCertificate({ ...base, ...change })).toEqual({
      eligible: reasons.length === 0,
      reasons,
    });
  });

  it("lists live completed batches beside the samples, each reference once", async () => {
    const list = await candidates();
    expect(list).toEqual(expect.arrayContaining(["ENR-2026-000013", "ENR-2026-000015", eligible]));
    // A running batch.
    expect(list).not.toContain("ENR-2026-000016");
    expect(new Set(list).size).toBe(list.length);
    expect((await issue(["ENR-2026-000015"])).body.code).toBe("not_eligible");
    expect((await issue(["ENR-2026-000013"])).body.certificates[0]).toMatchObject({
      studentId: "STU-2026-00006",
      courseCode: "AI2601-101",
    });
    expect(await candidates()).not.toContain("ENR-2026-000013");
  });
});

describe("verification and own certificates", () => {
  it("shows a student only their own, with the verification link", async () => {
    expect((await callApi(null, "GET", "/certificates/my-certificates")).status).toBe(401);
    for (const role of ["trainer", "coordinator", "finance", "admin"] as const)
      expect((await callApi(role, "GET", "/certificates/my-certificates")).status).toBe(403);
    const { body } = await mine();
    expect(body).toMatchObject({ total: 1, page: 1 });
    expect(body.certificates[0].number).toBe("CERT-2026-00029");
    expect(body.certificates[0].verificationUrl).toBe(
      "http://localhost/verify/demo-CERT-2026-00029",
    );
    expect(body.certificates[0]).not.toHaveProperty("revokeReason");
  });

  it("gives a new certificate a random token that no admin answer repeats", async () => {
    // Finish the running batch, with the signed-in student present throughout.
    await trainerStore.write(
      seedTrainerBatches.map((record) =>
        record.id === "crs-2026-00002"
          ? {
              ...record,
              decision: "completed" as const,
              sessions: record.sessions.slice(0, 1),
              results: { "ENR-2026-000011": { score: 90, passed: true } },
            }
          : record,
      ),
    );
    const issued = await issue(["ENR-2026-000011"]);
    expect(issued.status).toBe(201);
    const { number } = issued.body.certificates[0];
    const link = (await mine()).body.certificates.find((c) => c.number === number)!.verificationUrl;
    const token = link.split("/verify/")[1];
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect((await verify(token)).status).toBe(200);
    const answers = [
      issued.body,
      (await callApi("admin", "GET", "/certificates")).body,
      (await callApi("admin", "GET", "/certificates/candidates")).body,
      (await callApi("admin", "GET", "/reports/certificates")).body,
      (await revoke(number)).body,
    ];
    for (const secret of ['"token"', token, "demo-CERT"])
      expect(JSON.stringify(answers)).not.toContain(secret);
  });

  it("verifies by token and by number, and shows a revocation at once", async () => {
    const byToken = () => verify<{ certificate: object }>("demo-CERT-2026-00029");
    const byNumber = () => verify<{ certificate: object }>("number/%20cert-2026-00029%20");
    expect(Object.keys((await byToken()).body.certificate).sort()).toEqual(
      "courseCode courseTitle endsAt issuedAt revokedAt startsAt status studentName".split(" "),
    );
    expect(Object.keys((await byNumber()).body.certificate).sort()).toEqual(
      "courseTitle issuedAt status".split(" "),
    );
    await revoke("CERT-2026-00029");
    expect((await byToken()).body.certificate).toMatchObject({ status: "revoked" });
    expect((await byNumber()).body.certificate).toMatchObject({ status: "revoked" });
  });

  it("answers unknown and malformed alike, and counts only successful lookups", async () => {
    const counts = async () => {
      const report = await callApi<CertificateReport>("admin", "GET", "/reports/certificates");
      const { lookupsByToken, lookupsByNumber } = report.body.summary;
      return [lookupsByToken, lookupsByNumber];
    };
    const missing = { status: 404, body: { code: "certificate_not_found" } };
    for (const path of ["nope", "a%20b", "number/CERT-2026-99999", "number/hello"])
      expect(await verify(path)).toEqual(missing);
    expect((await verify("rate-limited")).status).toBe(429);
    expect(await counts()).toEqual([112, 9]);
    await verify("demo-CERT-2026-00031");
    await verify("number/CERT-2026-00031");
    expect(await counts()).toEqual([113, 10]);
  });
});
