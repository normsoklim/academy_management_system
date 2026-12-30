import { getResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { StaffRole } from "@/lib/auth/permissions";

const account = (role: StaffRole) => ({
  id: `usr-${role}`,
  name: role,
  email: `${role}@example.com`,
  role,
});
const accounts = (["trainer", "coordinator", "finance", "admin"] as const).map(account);

let writes: string[];

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_FEATURE_PAYMENTS", "enabled");
  vi.resetModules();
  writes = [];
  // The dev-only store behind the mock API.
  vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
    if (!init?.method) return Response.json({ users: accounts, deletedEmails: [] });
    writes.push(init.method);
    return Response.json({ user: account("coordinator") });
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function call(as: StaffRole, method: "POST" | "DELETE", target: StaffRole) {
  const { handlers } = await import("./handlers");
  const url = `http://localhost/api/v1/users${method === "DELETE" ? `/usr-${target}` : ""}`;
  const input = { email: "new@example.com", role: target };
  const response = await getResponse(
    handlers,
    new Request(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        cookie: `aa_access=1; aa_refresh=${encodeURIComponent(`${as}@example.com`)}`,
      },
      body: method === "POST" ? JSON.stringify(input) : undefined,
    }),
    { baseUrl: "http://localhost" },
  );
  return response?.status;
}

it.each([
  ["admin", "POST", "admin", 403],
  ["admin", "DELETE", "admin", 409],
  ["admin", "POST", "trainer", 403],
  ["coordinator", "POST", "coordinator", 403],
  ["coordinator", "DELETE", "trainer", 403],
  ["finance", "DELETE", "coordinator", 403],
] as const)("%s cannot %s a %s account", async (as, method, target, status) => {
  expect(await call(as, method, target)).toBe(status);
  expect(writes).toEqual([]);
});

it("does not sign in the removed superadmin email; admin@example.com is the one Administrator", async () => {
  const { handlers } = await import("./handlers");
  const response = await getResponse(
    handlers,
    new Request("http://localhost/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@example.com",
        password: "password123",
        remember: false,
      }),
    }),
    { baseUrl: "http://localhost" },
  );
  expect(response?.status).toBe(401);
});

it.each([
  ["admin", "POST", "coordinator", 201],
  ["admin", "POST", "finance", 201],
  ["admin", "DELETE", "trainer", 200],
  ["admin", "DELETE", "finance", 200],
] as const)("%s can %s a %s account", async (as, method, target, status) => {
  expect(await call(as, method, target)).toBe(status);
  expect(writes).toEqual([method]);
});
