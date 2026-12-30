import { expect, test } from "@playwright/test";

// P2.4-06. Needs the promotions and payments flags.
test("a guest registers a group of 2 and goes on to pay", async ({ page }) => {
  await page.goto("/en/enroll/group?course=AI2701-201");
  test.skip(
    (await page.getByRole("heading", { level: 1, name: "Register a group" }).count()) === 0,
    "the promotions or payments flag is off",
  );

  // The same attendee cannot register for a batch twice, so each run uses new emails.
  const run = Date.now();
  await expect(page.locator("#group-courseCode")).toHaveValue("AI2701-201");
  for (const [prefix, name, email] of [
    ["organizer", "E2E Organizer", `organizer.${run}@example.com`],
    ["attendees-0", "E2E Attendee One", `one.${run}@example.com`],
    ["attendees-1", "E2E Attendee Two", `two.${run}@example.com`],
  ]) {
    await page.locator(`#group-${prefix}-name`).fill(name);
    await page.locator(`#group-${prefix}-email`).fill(email);
    await page.locator(`#group-${prefix}-phone`).fill("012-000-780");
  }
  await page.getByRole("button", { name: "Save our seats" }).click();

  await expect(page.getByRole("heading", { name: "Pay to confirm your seats" })).toBeFocused({
    timeout: 15_000,
  });
  await expect(page.getByText(/^GRP-\d{4}-\d{6}$/)).toBeVisible();

  await page.getByRole("link", { name: "Pay now" }).click();
  await expect(page).toHaveURL(/\/en\/checkout\/[^/]+$/);
  await expect(page.getByRole("button", { name: "Show QR code" })).toBeVisible();
});
