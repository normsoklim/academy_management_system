import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { login } from "./helpers";

// D63: the KPI dashboard. Needs NEXT_PUBLIC_FEATURE_KPI and the other flags.
test("the Administrator reads the KPIs, changes the dates and exports them", async ({ page }) => {
  await login(page, "admin@example.com", {
    next: "/admin/kpis?from=2026-12-01&to=2026-12-31",
  });
  const cards = page.getByRole("main").getByRole("listitem");
  await expect(cards).toHaveCount(9, { timeout: 20_000 });
  const completion = cards.filter({ hasText: "Course completion" });
  await expect(completion).toContainText("84.6%");
  await expect(completion).toContainText("Before: No data");

  // The number is the one of the report behind it.
  const enrollments = cards.filter({ hasText: "Confirmed enrollments" });
  const value = await enrollments.getByRole("paragraph").first().innerText();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).press("Enter");
  const file = await readFile(await (await download).path(), "utf8");
  expect(file).toMatch(
    new RegExp(`Confirmed enrollments"?,"?Confirmed"?,"?Number"?,"?${value}\\b`),
  );
  await enrollments.getByRole("link").press("Enter");
  await expect(page).toHaveURL(/\/admin\/reports\?from=2026-12-01&to=2026-12-31/);
  await expect(page.getByText("Confirmed seats in the selected range").locator("..")).toContainText(
    value,
    { timeout: 15_000 },
  );

  await page.goBack();
  await page.getByRole("button", { name: "This year" }).press("Enter");
  await expect(page).toHaveURL(/from=\d{4}-01-01$/);
  await expect(cards).toHaveCount(9, { timeout: 20_000 });
});

test("Trainer Management cannot open the KPIs", async ({ page }) => {
  await login(page, "coordinator@example.com", { next: "/admin/kpis" });
  await expect(page.getByRole("link", { name: "Reports", exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("link", { name: "KPI dashboard" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Export CSV" })).toHaveCount(0);
});
