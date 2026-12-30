import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getQueue, openProof } from "./api";

const replace = vi.fn();
const close = vi.fn();
let proofUrl = "";
let broken = "";

beforeEach(() => {
  vi.stubGlobal("window", { open: () => ({ location: { replace }, close }) });
  vi.stubGlobal("fetch", async (url: string) => {
    if (broken && url.endsWith(broken)) return Response.json({}, { status: 500 });
    return Response.json({ payment: { id: url.split("/").at(-1), proofUrl } });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  broken = "";
});

describe("openProof", () => {
  it("asks for a fresh link on every click", async () => {
    for (proofUrl of ["https://example.com/1", "https://example.com/2"]) {
      expect(await openProof("a")).toBe(true);
      expect(replace).toHaveBeenLastCalledWith(proofUrl);
    }
  });

  it("closes the empty tab when the call fails", async () => {
    broken = "/a";
    expect(await openProof("a")).toBe(false);
    expect(close).toHaveBeenCalled();
  });
});

describe("getQueue", () => {
  it("asks for the longest waiting and shows the newest on top", async () => {
    let asked = "";
    vi.stubGlobal("fetch", async (url: string) => {
      asked = url;
      return Response.json({ payments: [{ id: "old" }, { id: "new" }], total: 2 });
    });
    expect((await getQueue()).items.map((p) => p.id)).toEqual(["new", "old"]);
    expect(asked).toContain("sort=oldest");
  });
});
