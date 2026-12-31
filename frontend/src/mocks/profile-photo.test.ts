import { getResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";

import { handlers } from "./handlers";
import { stubStores } from "./phase2/test-api";

async function api(method: string, path: string, email: string, body?: object) {
  const response = await getResponse(
    handlers,
    new Request(`http://localhost/api/v1${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        cookie: email && `aa_access=1; aa_refresh=${encodeURIComponent(email)}`,
      },
      body: body && JSON.stringify(body),
    }),
    { baseUrl: "http://localhost" },
  );
  return { status: response!.status, body: await response!.json() };
}
const student = "dalin@example.com";
const image = { contentType: "image/png", size: 1000 };
const photoOf = async (email: string) =>
  (await api("GET", "/auth/me", email)).body.user.photoUrl as string | null | undefined;

beforeEach(() => {
  vi.unstubAllGlobals();
  stubStores();
});

it("saves a picture for one student and removes it again", async () => {
  expect(await photoOf(student)).toBeNull();
  const { photoUrl } = (await api("POST", "/uploads/profile-photo", student, image)).body;
  expect((await api("PUT", "/me/photo", student, { photoUrl })).body).toEqual({ photoUrl });
  expect(await photoOf(student)).toBe(photoUrl);
  expect(await photoOf("empty@example.com")).toBeNull();

  expect((await api("PUT", "/me/photo", student, { photoUrl: null })).status).toBe(200);
  expect(await photoOf(student)).toBeNull();
});

it("refuses other files, other addresses, staff and visitors", async () => {
  for (const file of [
    { ...image, contentType: "image/svg+xml" },
    { ...image, size: 3_000_000 },
  ])
    expect((await api("POST", "/uploads/profile-photo", student, file)).status).toBe(400);
  for (const body of [{ photoUrl: "https://elsewhere.example.com/a.png" }, {}])
    expect((await api("PUT", "/me/photo", student, body)).status).toBe(400);
  for (const [email, status] of [
    ["admin@example.com", 403],
    ["", 401],
  ] as const) {
    expect((await api("POST", "/uploads/profile-photo", email, image)).status).toBe(status);
    expect((await api("PUT", "/me/photo", email, { photoUrl: null })).status).toBe(status);
  }
});
