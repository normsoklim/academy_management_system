import { expect, test } from "@playwright/test";

// P2.3-05. The mock Bakong pays 10 seconds after the QR code is made (src/mocks/phase2/checkout.ts).
test("a guest enrolls, scans the KHQR code and the seat confirms by itself", async ({ page }) => {
  await page.goto("/en/enroll?course=AI2701-201");
  await page.locator("#enroll-name").fill("E2E Payer");
  await page.locator("#enroll-email").fill("payer.e2e@example.com");
  await page.locator("#enroll-phone").fill("012-000-778");
  await page.getByRole("button", { name: "Save my seat" }).click();

  const done = page.getByRole("heading", {
    name: /^(Your seat is saved|Pay to confirm your seat)$/,
  });
  await expect(done).toBeVisible({ timeout: 15_000 });
  test.skip((await done.innerText()) === "Your seat is saved", "the payments flag is off");

  await page.getByRole("link", { name: "Pay now" }).click();
  await expect(page).toHaveURL(/\/en\/checkout\/[0-9a-f]{32}$/);
  await page.getByRole("button", { name: "Show QR code" }).click();
  await expect(page.getByRole("heading", { name: "Scan to pay" })).toBeFocused();
  await expect(page.getByRole("img", { name: /KHQR code to pay \$/ })).toBeVisible();

  await expect(page.getByRole("heading", { name: "Payment received" })).toBeFocused({
    timeout: 25_000,
  });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible();
});

// P2.3-08. The payment only reaches "checking": Finance decides it.
test("a guest pays by bank transfer and waits for staff to check it", async ({ page }) => {
  await page.goto("/en/enroll?course=AI2701-201");
  await page.locator("#enroll-name").fill("E2E Transfer");
  await page.locator("#enroll-email").fill("transfer.e2e@example.com");
  await page.locator("#enroll-phone").fill("012-000-779");
  await page.getByRole("button", { name: "Save my seat" }).click();

  const done = page.getByRole("heading", {
    name: /^(Your seat is saved|Pay to confirm your seat)$/,
  });
  await expect(done).toBeVisible({ timeout: 15_000 });
  test.skip((await done.innerText()) === "Your seat is saved", "the payments flag is off");

  await page.getByRole("link", { name: "Pay now" }).click();
  await page.getByRole("radio", { name: /Bank transfer/ }).check();
  await page.getByRole("button", { name: "Show bank details" }).click();
  await expect(page.getByRole("heading", { name: "Pay by bank transfer" })).toBeFocused();

  await page.locator("#transfer-reference").fill("TRF-E2E-1");
  await page.locator("#transfer-proof").setInputFiles({
    name: "proof.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 demo"),
  });
  await page.getByRole("button", { name: "Send for checking" }).click();
  await expect(page.getByRole("heading", { name: "We are checking your transfer" })).toBeFocused({
    timeout: 15_000,
  });
});
