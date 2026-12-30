import { expect, test } from "@playwright/test";

import { login } from "./helpers";

// P2.5-10 and P2.5-12. Needs the certificates flag.
test.beforeEach(async ({ page }) => {
  await page.goto("/en/verify");
  test.skip(
    (await page.getByRole("heading", { level: 1, name: "Check a certificate" }).count()) === 0,
    "the certificates flag is off",
  );
});

test("a QR link shows a valid or a revoked certificate", async ({ page }) => {
  await page.goto("/en/verify/demo-CERT-2026-00029");
  await expect(page.getByRole("heading", { name: "Valid", exact: true })).toBeFocused({
    timeout: 15_000,
  });
  await expect(page.getByText("SOK Malis")).toBeVisible();

  await page.goto("/en/verify/demo-CERT-2026-00031");
  await expect(page.getByRole("heading", { name: "Revoked", exact: true })).toBeVisible({
    timeout: 15_000,
  });
});

test("a typed number shows no name, and an unknown code is not found", async ({ page }) => {
  const field = page.getByLabel("Certificate number or code");
  await field.fill(" cert-2026-00029 ");
  await field.press("Enter");
  await expect(page).toHaveURL(/\/en\/verify\?number=CERT-2026-00029$/);
  await expect(page.getByRole("heading", { name: "Valid", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("SOK Malis")).toHaveCount(0);

  await page.getByRole("link", { name: "Check another certificate" }).click();
  await field.fill("no-such-code");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Certificate not found" })).toBeVisible({
    timeout: 15_000,
  });
});

test("a student sees their own certificate", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/account/certificates" });
  await expect(page.getByRole("heading", { name: "My certificates" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PDF CERT-2026-00029" })).toBeVisible({
    timeout: 15_000,
  });
});
