import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test("Coordinator creates a draft and Admin publishes it", async ({ page, request }) => {
  const snapshot = await (await request.get("/dev/mock-courses")).json();

  try {
    // Coordinator creates a new webinar draft.
    await login(page, "coordinator@example.com", { next: "/admin" });
    await page.goto("/admin/courses/new");
    await expect(page.getByRole("heading", { name: "New course or webinar" })).toBeVisible();

    await page.locator("#course-title").fill("E2E Coordinator Webinar");
    await page.locator("#course-summary").fill("Draft created by the Coordinator E2E test.");
    await page.locator("#course-mode").selectOption("online_live");
    await page.locator("#course-venue").fill("Zoom");
    await page.locator("#course-durationLabel").fill("1 day");
    await page.locator("#course-startsAt").fill("2027-04-10T09:00");
    await page.locator("#course-endsAt").fill("2027-04-10T12:00");
    await page.locator("#course-deadline").fill("2027-04-08T17:00");
    await page.locator("#course-capacity").fill("20");
    await page.locator("#course-fee").fill("25");
    await page.getByRole("checkbox", { name: "SMEs" }).check();
    await page.getByRole("button", { name: "Save draft" }).click();

    const notice = page.getByRole("status").filter({ hasText: "Draft saved with code" });
    await expect(notice).toBeVisible({ timeout: 15_000 });
    const code = (await notice.innerText()).match(/[A-Z]{2,3}\d{4}-\d{3}/)?.[0];
    expect(code).toBeTruthy();
    await expect(page).toHaveURL(/\/admin\/courses\/crs-2026-\d+\?saved=created$/);
    const courseId = new URL(page.url()).pathname.split("/").pop()!;

    // Coordinators can edit drafts but cannot publish.
    await expect(
      page.getByText("Only the Administrator can publish, archive or delete a course."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);

    // Admin signs in and publishes the same draft.
    await page.context().clearCookies();
    await login(page, "admin@example.com", { next: `/admin/courses/${courseId}` });
    await expect(page.getByRole("heading", { name: "E2E Coordinator Webinar" })).toBeVisible();

    await page.getByRole("button", { name: "Publish", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: `Publish ${code}?` })).toBeVisible();
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();

    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Published. The course now shows on the website." }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
  } finally {
    // Put the shared mock course store back so repeated local runs stay clean.
    await request.put("/dev/mock-courses", { data: snapshot });
  }
});

test("Coordinator is blocked from Users and from publishing", async ({ page }) => {
  await login(page, "coordinator@example.com", { next: "/admin" });

  const sidebar = page.getByRole("navigation", { name: "Admin sections" });
  await expect(sidebar.getByRole("link", { name: "Dashboard" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Users" })).toHaveCount(0);

  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "You cannot open this page" })).toBeVisible();

  const apiStatus = await page.evaluate(async () => {
    const response = await fetch("/api/admin/courses/crs-2026-00020/publish", {
      method: "POST",
      credentials: "include",
    });
    return response.status;
  });
  expect(apiStatus).toBe(403);

  await page.goto("/admin/courses/crs-2026-00020");
  await expect(page.getByRole("heading", { name: "Tax Essentials for Freelancers" })).toBeVisible();
  await expect(
    page.getByText("Only the Administrator can publish, archive or delete a course."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toHaveCount(0);
});

test("Admin finds a registration and exports it as CSV", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin/registrations" });
  await expect(page.getByRole("heading", { name: "Registrations" })).toBeVisible();
  await expect(page.getByText(/ENR-\d{4}-\d{6}/).first()).toBeVisible({ timeout: 15_000 });

  const search = page.getByRole("searchbox");
  await search.fill("ENR-2026-000012");

  const row = page.getByRole("row").filter({ hasText: "ENR-2026-000012" });
  await expect(row).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "ENR-2026-000011" })).toHaveCount(0);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("registrations.csv");

  const path = await download.path();
  expect(path).toBeTruthy();
  const csv = await readFile(path!, "utf8");
  expect(csv).toContain("Reference");
  expect(csv).toContain("ENR-2026-000012");
  expect(csv).not.toContain("ENR-2026-000011");
});
