import { expect, test } from "@playwright/test";

import { login } from "./helpers";

test("Dashboard search always shows the latest search, and paging stays in the URL", async ({
  page,
}) => {
  await login(page, "admin@example.com", { next: "/admin" });
  const sidebar = page.getByRole("navigation", { name: "Admin sections" });
  const box = page.getByRole("searchbox", { name: "Search table" });

  for (const reference of ["ENR-2026-000012", "ENR-2026-000008"]) {
    await sidebar.getByRole("link", { name: "Dashboard" }).click();
    const search = page.getByRole("searchbox", { name: /Search name/ });
    await search.fill(reference);
    await search.press("Enter");
    await expect(page).toHaveURL(new RegExp(`q=${reference}`));
    await expect(box).toHaveValue(reference);
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await expect(page.locator("tbody")).toContainText(reference);
  }

  // The sidebar link clears the search too.
  // Its category is open on this page, and can be closed.
  const people = sidebar.getByRole("button", { name: /^People/ });
  await expect(people).toHaveAttribute("aria-expanded", "true");
  await people.press("Enter");
  await expect(sidebar.getByRole("link", { name: "Registrations" })).toHaveCount(0);
  await people.press("Enter");
  await sidebar.getByRole("link", { name: "Registrations" }).click();
  await expect(box).toHaveValue("");

  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.reload();
  await expect(page.getByText(/^Page 2 of/)).toBeVisible();
  await box.pressSequentially("ENR-2026", { delay: 15 });
  await expect(box).toHaveValue("ENR-2026");
  await expect(page).toHaveURL(/registrations\?q=ENR-2026$/);
});

test("Confirming never moves the panel on to the next person", async ({ page, request }) => {
  const snapshot = await (await request.get("/dev/mock-registrations")).json();
  // Nothing is owed for this one: with the payments flag on, an unpaid seat cannot be confirmed.
  const free = {
    ...snapshot.registrations[0],
    reference: "ENR-2026-009998",
    courseCode: "AI2701-201",
    status: "pending",
  };
  try {
    await request.put("/dev/mock-registrations", {
      data: { registrations: [free, ...snapshot.registrations] },
    });
    await login(page, "admin@example.com", { next: "/admin/registrations?status=pending" });
    const confirm = page.getByRole("button", { name: "Confirm", exact: true });
    await expect(confirm).toBeVisible();
    await page.getByRole("button", { name: /ENR-2026-009998/ }).click();
    await confirm.click();
    await expect(page.getByRole("status").filter({ hasText: "is now confirmed" })).toBeFocused();
    // Not a count of the rows: with more than one page of registrations, the next one moves up.
    await expect(page.locator("tbody tr").filter({ hasText: "ENR-2026-009998" })).toHaveCount(0);
    await expect(confirm).toHaveCount(0);
  } finally {
    await request.put("/dev/mock-registrations", { data: snapshot });
  }
});

test("An abandoned new form opens empty next time", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin/trainers" });
  const add = page.getByRole("link", { name: "Add trainer", exact: true });
  await add.click();
  await page.locator("#trainer-firstName").fill("Half typed");
  await page.getByRole("link", { name: "Cancel" }).click();
  await add.click();
  await expect(page.locator("#trainer-firstName")).toHaveValue("");
});

test("Assigning a trainer saves it and takes the course off the list", async ({
  page,
  request,
}) => {
  const snapshot = await (await request.get("/dev/mock-courses")).json();
  try {
    await login(page, "admin@example.com", { next: "/admin/trainers" });
    const select = page.getByLabel("Trainer for TAX2702-201");
    await select.selectOption({ label: "Dr. KEO Dara · AI" });
    await page.getByRole("button", { name: "Assign trainer to TAX2702-201" }).click();
    await expect(page.getByText("Dr. KEO Dara is now the trainer for TAX2702-201.")).toBeFocused();
    await expect(select).toHaveCount(0);

    // Next keeps the page mounted: an old message or unsaved choice must not come back.
    const other = page.getByLabel("Trainer for TAX2701-101");
    await other.selectOption({ index: 1 });
    const nav = page.getByRole("navigation", { name: "Admin sections" });
    await nav.getByRole("link", { name: "Events", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Events" })).toBeVisible();
    await nav.getByRole("link", { name: "Trainers", exact: true }).click();
    await expect(other).toBeVisible();
    await expect(other).toHaveValue("");
    await expect(page.getByText("is now the trainer for")).toHaveCount(0);

    await page.reload();
    await expect(page.getByLabel("Trainer for TAX2701-101")).toBeVisible();
    await expect(select).toHaveCount(0);
    const card = page.getByRole("article").filter({ hasText: "Dr. KEO Dara" });
    await expect(card.getByRole("link", { name: "TAX2702-201" })).toBeVisible();
  } finally {
    await request.put("/dev/mock-courses", { data: snapshot });
  }
});

test("Trainer Management assigns trainers to drafts, not to published courses", async ({
  page,
}) => {
  await login(page, "coordinator@example.com", { next: "/admin/trainers" });
  await expect(page.getByLabel("Trainer for TAX2704-101")).toBeVisible();
  await expect(page.getByLabel("Trainer for TAX2702-201")).toHaveCount(0);
});

test("Leaving the course form with unsaved changes asks first", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin/courses/crs-2026-00009" });
  const trainer = page.getByLabel("Trainer", { exact: true });
  await expect(trainer.locator("option")).not.toHaveCount(1);
  await trainer.selectOption({ index: 1 });
  const events = page
    .getByRole("navigation", { name: "Admin sections" })
    .getByRole("link", { name: "Events", exact: true });

  page.once("dialog", (dialog) => void dialog.dismiss());
  await events.click();
  await expect(page).toHaveURL(/crs-2026-00009$/);
  await expect(trainer).not.toHaveValue("");

  page.once("dialog", (dialog) => void dialog.accept());
  await events.click();
  await expect(page).toHaveURL(/\/admin\/events$/);
});
