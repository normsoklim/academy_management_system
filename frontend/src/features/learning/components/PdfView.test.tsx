import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchFile } from "@/lib/api/documents";

import { loadPdf } from "./PdfView";

vi.mock("@/lib/api/documents", () => ({ fetchFile: vi.fn(), saveFile: vi.fn() }));

const file = { blob: new Blob(["<p>"], { type: "text/html" }), name: "a.pdf" };
const settle = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => vi.restoreAllMocks());

describe("loadPdf", () => {
  const spy = () => ({
    create: vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x"),
    revoke: vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {}),
  });

  it("gives a PDF-typed URL and revokes it on close", async () => {
    const { revoke } = spy();
    vi.mocked(fetchFile).mockResolvedValue(file);
    const done = vi.fn();
    const close = loadPdf("/f", done, vi.fn());
    await settle();
    expect(done.mock.calls[0]![0].blob.type).toBe("application/pdf");
    close();
    expect(revoke).toHaveBeenCalledWith("blob:x");
  });

  it("creates no URL when closed while loading", async () => {
    const { create } = spy();
    vi.mocked(fetchFile).mockResolvedValue(file);
    const done = vi.fn();
    loadPdf("/f", done, vi.fn())();
    await settle();
    expect(create).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
  });

  it("reports a refused file", async () => {
    vi.mocked(fetchFile).mockRejectedValue(new Error("403"));
    const failed = vi.fn();
    loadPdf("/f", vi.fn(), failed);
    await settle();
    expect(failed).toHaveBeenCalled();
  });
});
