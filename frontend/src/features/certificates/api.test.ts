import { afterEach, expect, it, vi } from "vitest";

import { verifyCertificate } from "./api";

afterEach(() => vi.unstubAllGlobals());

it("answers not found for dots, which would change the address of the check", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const lookup of [{ number: ".." }, { number: "." }, { token: ".." }])
    await expect(verifyCertificate(lookup)).rejects.toMatchObject({
      status: 404,
      body: { code: "certificate_not_found" },
    });
  expect(fetch).not.toHaveBeenCalled();
});
