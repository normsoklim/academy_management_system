import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  uploadReconciliation,
  type Reconciliation,
  type ReconciliationDetail,
} from "@/features/finance/api";

import { auditStore } from "./store";
import { callApi, stubStores } from "./test-api";

beforeEach(stubStores);
afterEach(() => vi.unstubAllGlobals());

function form(csv: string, from = "2026-12-01", to = "2026-12-31") {
  const body = new FormData();
  body.set("file", new File([csv], "settlement.csv", { type: "text/csv" }));
  body.set("from", from);
  body.set("to", to);
  return body;
}

const GOOD = "provider_reference,amount,currency,date\nBKG-TEST-1,25.00,USD,2026-12-05";
const list = () =>
  callApi<{ total: number; reconciliations: Reconciliation[] }>(
    "finance",
    "GET",
    "/reconciliations",
  );

describe("finance mocks", () => {
  it("lets finance.view read and only finance.manage write", async () => {
    for (const path of [
      "/reconciliations",
      "/reconciliations/rec-000001",
      "/reports/finance",
    ]) {
      expect((await callApi(null, "GET", path)).status).toBe(401);
      for (const role of ["student", "trainer", "coordinator"] as const)
        expect((await callApi(role, "GET", path)).status).toBe(403);
      for (const role of ["finance", "admin"] as const)
        expect((await callApi(role, "GET", path)).status).toBe(200);
    }
    const resolve = "/reconciliations/rec-000001/mismatches/mis-000001/resolve";
    for (const role of ["student", "trainer", "coordinator", "admin"] as const) {
      expect((await callApi(role, "POST", "/reconciliations", form(GOOD))).status).toBe(403);
      expect((await callApi(role, "POST", resolve, { note: "x" })).status).toBe(403);
    }
    expect((await callApi(null, "POST", resolve, { note: "x" })).status).toBe(401);
    // Every mocked read waits 300 ms.
  }, 20_000);

  it("sends the upload as multipart, not JSON", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({}));
    vi.stubGlobal("fetch", fetchMock);
    const file = new File([GOOD], "settlement.csv", { type: "text/csv" });
    await uploadReconciliation({ file, from: "2026-12-01", to: "2026-12-31" });
    const sent = new Request("http://localhost/x", fetchMock.mock.calls[0][1]);
    expect(sent.headers.get("content-type")).toMatch(/^multipart\/form-data; boundary=/);
    expect((await sent.formData()).get("from")).toBe("2026-12-01");
  });

  it("stores an upload and records it", async () => {
    const res = await callApi<ReconciliationDetail>(
      "finance",
      "POST",
      "/reconciliations",
      form(GOOD),
    );
    expect(res.status).toBe(201);
    expect(res.body.reconciliation).toMatchObject({
      fileName: "settlement.csv",
      providerTotalCents: 2500,
    });
    expect((await list()).body.reconciliations[0].id).toBe(res.body.reconciliation.id);
    expect((await auditStore.read())[0].action).toBe("reconciliation_uploaded");
  });

  it("stores nothing when the file or period is bad", async () => {
    const post = (body: FormData) => callApi("finance", "POST", "/reconciliations", body);
    expect((await post(form(`${GOOD}\nbroken`))).body).toEqual({ code: "csv_invalid", row: 3 });
    expect((await post(form(GOOD, "2026-12-31", "2026-12-01"))).body).toEqual({
      errors: { to: "periodInvalid" },
    });
    expect((await post(new FormData())).body).toMatchObject({ errors: { file: "fileRequired" } });
    expect((await post(form("x".repeat(5 * 1024 * 1024 + 1)))).body).toEqual({
      errors: { file: "fileTooLarge" },
    });
    expect((await list()).body.total).toBe(1);
  });

  it("resolves a mismatch once", async () => {
    const base = "/reconciliations/rec-000001/mismatches";
    const resolve = (id: string, note: string) =>
      callApi("finance", "POST", `${base}/${id}/resolve`, { note });
    expect((await resolve("mis-000001", " ")).body).toEqual({ errors: { note: "noteRequired" } });
    expect((await resolve("nope", "ok")).body).toEqual({ code: "mismatch_not_found" });
    expect((await resolve("mis-000001", "Checked")).status).toBe(200);
    expect((await resolve("mis-000001", "Again")).body).toEqual({ code: "already_resolved" });
    expect((await list()).body.reconciliations[0].openCount).toBe(0);
  });
});
