import { expect, test } from "@playwright/test";

import { login } from "./helpers";

// A member has a different account button, menu and a membership card; a normal account does not.
test("a normal account keeps the plain look and a short account menu", async ({ page }) => {
  // Not student@example.com: that one may have joined on a dev server that is in use.
  await login(page, "never.joined@example.com", { next: "/en/account" });
  const chip = page.getByRole("banner").getByRole("button", { name: /SOK Malis/ });
  await expect(chip).toContainText("My account");
  await chip.click();
  await expect(page.getByRole("menuitem", { name: "My account" })).toBeVisible();
  for (const name of ["My enrollments", "My membership", "Become a member"])
    await expect(page.getByRole("menuitem", { name })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Your membership card" })).toHaveCount(0);
});

test("a member sees Member on the account button and a membership card", async ({ page }) => {
  await login(page, "nhem.dalin@example.com", { next: "/en/account" });
  const tab = page.getByRole("navigation", { name: /account/i }).getByText("Membership");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await tab.count()) === 0, "the membership flag is off");
  await expect(page.getByRole("region", { name: "Your membership card" })).toContainText(
    "Member since",
  );
  const chip = page.getByRole("banner").getByRole("button", { name: /Member$/ });
  await chip.press("Enter");
  await expect(page.getByRole("menuitem", { name: "My account" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "My membership" })).toHaveCount(0);
});
