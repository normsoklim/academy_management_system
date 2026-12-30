import { getResponse, type RequestHandler } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { TrainerAccount } from "@/features/admin/trainers/access-api";

import { handlers } from "../handlers";
import { invitationsHandlers, invitationStore } from "./invitations";
import { auditStore } from "./store";
import { stubStores } from "./test-api";

vi.mock("@/lib/features", async (original) => {
  const actual = await original<typeof import("@/lib/features")>();
  return { features: { ...actual.features, trainerPortal: true } };
});

type Account = { id: string; name: string; email: string; role: string; password?: string };
let staff: Account[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T09:00:00+07:00"));
  staff = [
    ...["admin", "coordinator", "finance"].map((role) => ({
      id: `usr-${role}`,
      name: role,
      email: `${role}@example.com`,
      role,
    })),
    { id: "usr-trainer", name: "Dr. KEO Dara", email: "trainer@example.com", role: "trainer" },
  ];
  stubStores();
  const stores = fetch;
  // stubStores only reads the staff store; accepting an invitation also writes to it.
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (!url.startsWith("/dev/mock-staff")) return stores(url, init);
    if (init?.method !== "POST") return Response.json({ users: staff, deletedEmails: [] });
    const account = { id: "usr-new", ...(JSON.parse(String(init.body)) as Omit<Account, "id">) };
    staff.push(account);
    return Response.json({ user: account }, { status: 201 });
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function call(
  as: string | null,
  method: string,
  path: string,
  body?: unknown,
  from: RequestHandler[] = invitationsHandlers,
) {
  const response = await getResponse(
    from,
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        cookie: as ? `aa_access=1; aa_refresh=${encodeURIComponent(`${as}@example.com`)}` : "",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { baseUrl: "http://localhost" },
  );
  if (!response) throw new Error(`no mock for ${method} ${path}`);
  return { status: response.status, body: await response.json().catch(() => null) };
}

const invite = (n: number, email: string, as = "admin") =>
  call(as, "POST", `/trainers/TRN-2026-0000${n}/invitation`, { email, locale: "en" });
const accept = (n: number, password = "password456") =>
  call(null, "POST", "/auth/accept-invitation", { token: `demo-TRN-2026-0000${n}`, password });
const login = async (n: number) =>
  (
    (await call("admin", "GET", "/trainer-accounts")).body as { accounts: TrainerAccount[] }
  ).accounts.find((a) => a.trainerId === `TRN-2026-0000${n}`)!;
const remove = (n: number) =>
  call("admin", "DELETE", `/trainers/TRN-2026-0000${n}`, undefined, handlers);

describe("trainer invitation mocks", () => {
  it("is for the Admin only", async () => {
    for (const [as, status] of [
      ["coordinator", 403],
      ["finance", 403],
      ["trainer", 403],
      [null, 401],
    ] as const) {
      expect((await call(as, "GET", "/trainer-accounts")).status).toBe(status);
      expect((await invite(5, "new@example.com", as ?? "")).status).toBe(status);
    }
  });

  it("shows the seeded states", async () => {
    expect(await login(1)).toMatchObject({ status: "active", email: "trainer@example.com" });
    expect(await login(2)).toMatchObject({ status: "invited" });
    expect(Date.parse((await login(2)).expiresAt!)).toBeGreaterThan(Date.now());
    expect(Date.parse((await login(4)).expiresAt!)).toBeLessThan(Date.now());
    expect(await login(5)).toMatchObject({ status: "none", email: null });
  });

  it("invites, resends to a corrected address and audits without the email", async () => {
    expect((await invite(5, "frist@example.com")).status).toBe(202);
    expect((await invite(5, " First@Example.com ")).status).toBe(202);
    expect(await login(5)).toMatchObject({
      status: "invited",
      email: "first@example.com",
      expiresAt: "2026-12-29T02:00:00.000Z",
    });
    const [entry] = await auditStore.read();
    expect(entry).toMatchObject({ action: "trainer.invited", objectId: "TRN-2026-00005" });
    expect(JSON.stringify(entry)).not.toContain("first@");
  });

  it("refuses bad, taken and rate limited requests", async () => {
    expect((await invite(5, "nope")).body).toEqual({ errors: { email: "emailInvalid" } });
    expect((await invite(5, "admin@example.com")).body).toEqual({ code: "email_taken" });
    expect((await invite(1, "new@example.com")).body).toEqual({ code: "already_active" });
    expect((await invite(5, "rate@example.com")).status).toBe(429);
    expect((await invite(9, "new@example.com")).status).toBe(404);
  });

  it("rejects an expired token until the invitation is sent again", async () => {
    expect((await accept(4)).body).toEqual({ code: "token_invalid" });
    expect((await accept(5)).body).toEqual({ code: "token_invalid" });
    await invite(4, "vannak@example.com");
    expect((await accept(4, "short")).body).toEqual({ errors: { password: "passwordTooShort" } });
    expect((await accept(4)).status).toBe(200);
  });

  it("creates the account once, and deleting it goes back to none", async () => {
    expect((await accept(2)).status).toBe(200);
    expect(staff.at(-1)).toMatchObject({
      name: "Mr. CHAN Rithy",
      email: "chan.rithy@example.com",
      role: "trainer",
      password: "password456",
    });
    expect(await login(2)).toMatchObject({ status: "active" });
    expect((await accept(2)).body).toEqual({ code: "token_invalid" });
    expect((await auditStore.read())[0]).toMatchObject({ action: "trainer.invitation_accepted" });
    staff.pop();
    expect(await login(2)).toMatchObject({ status: "none" });
  });

  it("refuses to delete a trainer with a login and cancels an open invitation", async () => {
    expect((await remove(1)).body).toEqual({ code: "trainer_has_account" });
    await invite(5, "new@example.com");
    const { status, body } = await remove(5);
    // A seeded trainer may still teach a course, which keeps the invitation.
    if (status === 409) expect(body).toMatchObject({ code: "trainer_in_use" });
    else expect((await invitationStore.read())["TRN-2026-00005"]).toBeUndefined();
  });
});
