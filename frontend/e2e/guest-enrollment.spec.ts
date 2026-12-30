import { expect, test } from "@playwright/test";

test("visitor browses the catalog and enrolls as a guest", async ({ page }) => {
  await page.goto("/en/courses?category=AI");
  await expect(page.getByRole("heading", { name: "Find your next course" })).toBeVisible();

  await page
    .getByRole("link", { name: /AI2701-201/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/en\/courses\/AI2701-201$/);

  await page.getByRole("link", { name: "Register as guest" }).click();
  await expect(page).toHaveURL(/\/en\/enroll\?course=AI2701-201$/);
  await expect(page.locator("#enroll-courseCode")).toHaveValue("AI2701-201");

  await page.locator("#enroll-name").fill("E2E Guest");
  await page.locator("#enroll-email").fill("guest.e2e@example.com");
  await page.locator("#enroll-phone").fill("012-000-777");
  await page.locator("#enroll-organization").fill("Example Co., Ltd");
  await page.locator("#enroll-position").fill("Operations Officer");

  await page.getByRole("button", { name: "Save my seat" }).click();

  await expect(
    page.getByRole("heading", { name: /^(Your seat is saved|Pay to confirm your seat)$/ }),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(/^ENR-2026-\d{6}$/)).toBeVisible();
  await expect(page.getByText("guest.e2e@example.com")).toBeVisible();
  await expect(page.getByText("AI Automation for Business Workflows").first()).toBeVisible();
});
