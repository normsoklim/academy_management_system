import { describe, expect, it } from "vitest";

import { verifyHref } from "./parse";

describe("verifyHref", () => {
  it("sends a certificate number in any case to the number check", () => {
    expect(verifyHref("  cert-2026-00029 ")).toBe("/verify?number=CERT-2026-00029");
  });

  it("sends anything else to the token check, encoded", () => {
    expect(verifyHref("demo-CERT-2026-00029")).toBe("/verify/demo-CERT-2026-00029");
    expect(verifyHref("a b/c?")).toBe("/verify/a%20b%2Fc%3F");
  });

  it("reads the token from a pasted link", () => {
    expect(verifyHref("https://example.com/en/verify/abc_-123?x=1")).toBe("/verify/abc_-123");
    expect(verifyHref("https://example.com/verify/abc/")).toBe("/verify/abc");
  });

  it("keeps a crafted link on the check page", () => {
    for (const link of [
      "https://example.com/en/verify/..\\..\\\\evil.example\\x",
      "https://example.com/verify/abc\\..\\x",
      "https://example.com/verify/../../x",
      "https://example.com/verify/%2e%2e",
      "//evil.example",
      "../x",
    ]) {
      const { origin, pathname } = new URL(verifyHref(link)!, "https://academy.example");
      expect(origin).toBe("https://academy.example");
      expect(pathname).toMatch(/^\/verify\/[^/\\]+$/);
    }
    expect(verifyHref("..")).toBeNull();
  });

  it("reads the number from a pasted number check", () => {
    expect(verifyHref("https://example.com/en/verify?number=CERT-2026-00029")).toBe(
      "/verify?number=CERT-2026-00029",
    );
  });

  it("returns null for an empty field", () => {
    expect(verifyHref("   ")).toBeNull();
  });
});
