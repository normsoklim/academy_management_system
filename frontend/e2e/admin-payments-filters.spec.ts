import { expect, test } from "@playwright/test";

import { login } from "./helpers";

// P2.3-12. Needs the payments flag. Reads only, so there is no mock data to put back.
test("Finance filters the payments list, and the queue stays whole", async ({ page }) => {
  await login(page, "finance@example.com", { next: "/admin/payments" });
  const heading = page.getByRole("heading", { level: 1, name: "Payments" });
  await expect(heading.or(page.getByText("This page could not be found"))).toBeVisible();
  test.skip((await heading.count()) === 0, "the payments flag is off");

  const list = page.getByRole("region", { name: "Courses" }).getByRole("table");
  const rows = list.locator("tbody tr");
  await expect(rows.first()).toBeVisible({ timeout: 15_000 });
  const queue = page.getByRole("region", { name: "Verification queue" }).getByRole("listitem");
  await expect(queue.first()).toBeVisible();
  const waiting = await queue.count();

  await page.getByLabel("Status", { exact: true }).selectOption("Verified");
  await page.getByLabel("Method", { exact: true }).selectOption("Bank transfer");
  await expect(page).toHaveURL(/status=paid&method=bank_transfer/);
  await expect(rows.filter({ hasText: "KHQR" })).toHaveCount(0);
  await expect(rows.filter({ hasNotText: "Verified" })).toHaveCount(0);
  await expect(queue).toHaveCount(waiting);

  // The address alone brings the same list back.
  await page.reload();
  await expect(page.getByLabel("Method", { exact: true })).toHaveValue("bank_transfer");

  await page.getByLabel("To", { exact: true }).fill("2020-01-01");
  await expect(page.getByText("No payments match.")).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/admin\/payments$/);
  await expect(rows.first()).toBeVisible();
});
