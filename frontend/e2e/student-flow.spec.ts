import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test("student registers, verifies email, then enrolls with prefilled profile", async ({ page }) => {
  const email = `student.e2e.${Date.now()}@example.com`;

  // Register.
  await page.goto("/en/register");
  await page.locator("#name").fill("E2E Student");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("password123");
  await page.locator("#confirm").fill("password123");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText(/The link works for 24 hours/)).toBeVisible();

  // Verify the email through the link from the email.
  await page.goto("/en/verify-email?token=e2e-verify-token");
  await expect(page.getByRole("heading", { name: "Your email is verified" })).toBeVisible();
  await page.getByRole("link", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/login$/);

  // Log in and enroll; profile details are prefilled and editable.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 15_000 });

  await page.goto("/en/enroll?course=AI2701-201");
  await expect(page.locator("#enroll-name")).toHaveValue("SOK Malis");
  await expect(page.locator("#enroll-email")).toHaveValue(email);
  await expect(page.locator("#enroll-phone")).toHaveValue("012-000-042");
  await expect(page.locator("#enroll-organization")).toHaveValue("Example Co., Ltd");
  await expect(page.locator("#enroll-position")).toHaveValue("Operations Manager");
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();

  await page.locator("#enroll-position").fill("E2E Tester");
  await page.getByRole("button", { name: "Save my seat" }).click();

  await expect(
    page.getByRole("heading", { name: /^(Your seat is saved|Pay to confirm your seat)$/ }),
  ).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText("You can see this enrollment in My enrollments")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
});

test("student links past guest enrollments with an email code", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/account" });
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();

  await page
    .getByRole("navigation", { name: "Account sections" })
    .getByRole("link", { name: "Link past enrollments" })
    .click();
  await expect(page).toHaveURL(/\/en\/account\/link-enrollment$/);
  await expect(page.getByRole("heading", { name: "Link past enrollments" })).toBeVisible();

  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.locator("#link-code").fill("123456");
  await page.getByRole("button", { name: "Link enrollments" }).click();

  await expect(page.getByRole("heading", { name: "Enrollments linked" })).toBeVisible();
  await expect(page.getByText("We linked 2 past enrollments to your account.")).toBeVisible();
});

test("A verification link that could not be checked can be tried again", async ({ page }) => {
  await page.addInitScript(() => {
    let failed = false;
    const real = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (failed || !url.endsWith("/api/v1/auth/verify-email")) return real(input, init);
      failed = true;
      return Promise.reject(new TypeError("Failed to fetch"));
    };
  });
  await page.goto("/en/verify-email?token=e2e-verify-token");
  await expect(page.getByRole("heading", { name: "We could not check your link" })).toBeVisible();
  await expect(page.getByText(/has expired/)).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Your email is verified" })).toBeVisible();

  // A link that really is used up still says so.
  await page.goto("/en/verify-email?token=expired");
  await page.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: /has expired or was already used/ }),
  ).toBeVisible();
});
