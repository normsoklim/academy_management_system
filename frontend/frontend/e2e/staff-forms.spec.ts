import { expect, test } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// P2.4-07. Needs the promotions flag.
test("a paused promotion stays paused when it is edited again, and a new one starts empty", async ({
  page,
}) => {
  const restore = keepMockData(page);
  await login(page, "admin@example.com", { next: "/admin/promotions/automatic" });
  const row = page.getByRole("row").filter({ hasText: "January early bird" });
  await expect(row.or(page.getByText("This page could not be found"))).toBeVisible({
    timeout: 15_000,
  });
  test.skip((await row.count()) === 0, "the promotions flag is off");
  const enabled = page.getByRole("checkbox", { name: "Enabled" });
  const back = page.getByRole("link", { name: "Back to promotions" });

  try {
    await row.getByRole("link", { name: /Edit/ }).click();
    await expect(enabled).toBeChecked({ timeout: 15_000 });
    await back.click();
    await row.getByRole("button", { name: /Pause/ }).click();
    await expect(row.getByText("Paused")).toBeVisible({ timeout: 15_000 });
    await row.getByRole("link", { name: /Edit/ }).click();
    // Never the old form first: saving it would switch the discount on again.
    await expect(page.getByText("Loading the form")).toBeVisible();
    await expect(enabled).not.toBeChecked({ timeout: 15_000 });
    await back.click();

    const create = page.getByRole("link", { name: "New promotion" });
    const name = page.getByRole("textbox", { name: "Name" });
    await create.click();
    await page.getByRole("button", { name: "Save promotion" }).click();
    await expect(name).toBeFocused();
    await name.fill("Test early bird");
    await page.getByLabel("Starts").fill("2027-01-01T00:00");
    await page.getByLabel("Ends").fill("2027-02-01T00:00");
    await page.getByRole("checkbox", { name: "TAX", exact: true }).check();
    await page.getByRole("button", { name: "Save promotion" }).click();
    await expect(page.getByRole("row").filter({ hasText: "Test early bird" })).toBeVisible({
      timeout: 15_000,
    });
    await create.click();
    await expect(name).toHaveValue("");
    await expect(page.getByRole("checkbox", { name: "TAX", exact: true })).not.toBeChecked();
  } finally {
    await restore();
  }
});

// T5.4
test("the new course form asks before leaving only after a change, and sums up its errors", async ({
  page,
}) => {
  let asked = 0;
  page.on("dialog", (dialog) => {
    asked++;
    void dialog.dismiss();
  });
  await login(page, "coordinator@example.com", { next: "/admin/courses" });
  const open = page.getByRole("link", { name: /(New|Create|Add)/ }).first();
  await open.click();
  const title = page.getByRole("textbox", { name: /^Title/ });
  await expect(title).toBeVisible({ timeout: 15_000 });
  const back = page
    .getByRole("main")
    .getByRole("link", { name: /courses/i })
    .first();
  await back.click();
  await expect(page).toHaveURL(/\/admin\/courses$/);
  expect(asked).toBe(0);

  await open.click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Check the fields marked below.")).toBeVisible();
  await expect(title).toBeFocused();
  await title.fill("Test course");
  await back.click();
  expect(asked).toBe(1);
  await expect(page).toHaveURL(/\/admin\/courses\/new$/);
});

// P2.5-02. Needs the trainer portal flag.
test("marks and results can be saved after a student left the batch", async ({ page }) => {
  const restore = keepMockData(page);
  const store = "/dev/mock-registrations";
  await login(page, "trainer@example.com", { next: "/admin/my-batches/crs-2026-00002" });
  const heading = page.getByRole("heading", { name: "Attendance", exact: true });
  await expect(heading.or(page.getByText("You cannot open this page"))).toBeVisible({
    timeout: 15_000,
  });
  test.skip((await heading.count()) === 0, "the trainer portal flag is off");
  const before = (await (await page.request.get(store)).json()) as {
    registrations: { reference: string; name: string; courseCode: string }[];
  };

  try {
    await page.getByRole("list", { name: "Sessions" }).getByRole("button").first().click();
    const mark = (name: string, status: string) =>
      page.getByRole("group", { name }).getByRole("button", { name: status });
    await mark("MAO Sreypov", "Excused").click();
    await mark("OUK Chanthou", "Late").click();
    await expect(page.getByText("2 unsaved changes")).toBeVisible();

    // Trainer Management cancels one of them meanwhile.
    await page.request.put(store, {
      data: {
        registrations: before.registrations.map((r) =>
          r.reference === "ENR-2026-000016" ? { ...r, status: "cancelled" } : r,
        ),
      },
    });
    const save = page.getByRole("button", { name: "Save attendance" });
    await save.click();
    await expect(page.getByText(/^The student list changed/)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("group", { name: "MAO Sreypov" })).toHaveCount(0);
    await expect(mark("OUK Chanthou", "Late")).toHaveAttribute("aria-pressed", "true");
    await save.click();
    await expect(page.getByText("Attendance saved.")).toBeVisible({ timeout: 15_000 });

    // The results list still shows the student who left.
    const result = (name: string) => page.getByRole("textbox", { name });
    await result("MAO Sreypov").fill("80");
    await result("OUK Chanthou").fill("75");
    await page.getByRole("button", { name: "Save results" }).click();
    await expect(page.getByText(/^The student list changed/)).toBeVisible({ timeout: 15_000 });
    await expect(result("MAO Sreypov")).toHaveCount(0);
    await expect(result("OUK Chanthou")).toHaveValue("75");
    await page.getByRole("button", { name: "Save results" }).click();
    await expect(page.getByText("Results saved.")).toBeVisible({ timeout: 15_000 });
  } finally {
    await page.request.put(store, { data: before });
    await restore();
  }
});

// T3.6b and P2.5-10
test("search finds the membership page by its description, and dots are not a certificate", async ({
  page,
}) => {
  // Khmer is switched off (i18n/routing.ts): its links open the English page.
  await page.goto("/km/search?q=monthly");
  await expect(page).toHaveURL(/\/en\/search\?q=monthly$/);
  await expect(page.locator('main a[href="/en/membership"]').first()).toBeVisible();
  await expect(page.getByText("Membership.hero.lead")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Language" })).toHaveCount(0);
  await page.goto("/en/verify?number=..");
  const missing = page.getByText("This page could not be found");
  const answer = page.getByRole("heading", { name: "Certificate not found" });
  await expect(answer.or(missing)).toBeVisible({ timeout: 15_000 });
  test.skip((await answer.count()) === 0, "the certificates flag is off");
  await page.getByRole("banner").getByRole("button", { name: "About" }).click();
  await page.getByRole("banner").getByRole("link", { name: "Check a certificate" }).click();
  await expect(page).toHaveURL(/\/en\/verify$/);
});
