import { expect, test, type Page } from "@playwright/test";

import { login } from "./helpers";

// D62: staff write the text of a course page. The mock course store is put back after each test.
let before: { courses: { id: string; code: string }[] };
test.beforeEach(async ({ request }) => {
  before = await (await request.get("/dev/mock-courses")).json();
});
test.afterEach(async ({ request }) => {
  await request.put("/dev/mock-courses", { data: before });
});

const openEditor = async (page: Page, code: string) => {
  const course = before.courses.find((c) => c.code === code)!;
  await login(page, "admin@example.com", { next: `/admin/courses/${course.id}` });
};

const skillsBox = (page: Page) => page.getByRole("textbox", { name: /^Skills they will gain/ });

async function addSkill(page: Page, skill: string) {
  const box = skillsBox(page);
  await expect(box).toBeVisible({ timeout: 15_000 });
  const old = await box.inputValue();
  await box.fill(old ? `${old}\n${skill}` : skill);
}

async function save(page: Page) {
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status").filter({ hasText: /saved|updated/i })).toBeVisible({
    timeout: 15_000,
  });
}

test("an admin adds a module and a skill, previews them unsaved and saves", async ({ page }) => {
  await openEditor(page, "TAX2704-101");
  await addSkill(page, "E2E bookkeeping");
  const modules = page.getByRole("group", { name: /^Module \d+$/ });
  const count = await modules.count();

  await page.getByRole("button", { name: "Add a module" }).press("Enter");
  await expect(modules).toHaveCount(count + 1);
  const added = modules.last();
  await expect(added.getByRole("textbox", { name: "Title" })).toBeFocused();
  await added.getByRole("textbox", { name: "Title" }).fill("E2E module");
  await added.getByRole("textbox", { name: "Description" }).fill("What the module covers.");

  const preview = page.getByRole("button", { name: "Preview", exact: true });
  await preview.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("E2E module")).toBeVisible();
  await expect(dialog.getByText("E2E bookkeeping")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(preview).toBeFocused();

  await save(page);
  await page.reload();
  await expect(modules.last().getByRole("textbox", { name: "Title" })).toHaveValue("E2E module", {
    timeout: 15_000,
  });
  await expect(skillsBox(page)).toHaveValue(/E2E bookkeeping$/);
});

test("a skill saved on a published course shows to a visitor", async ({ page }) => {
  // The public page reads what staff saved only with a Phase 2 flag on; this checks one of them.
  await page.goto("/en/membership");
  test.skip(
    await page.getByText("This page could not be found").isVisible(),
    "the membership flag is off",
  );
  await openEditor(page, "LAW2701-101");
  await addSkill(page, "E2E negotiation");
  await save(page);

  await page.context().clearCookies();
  await page.goto("/en/courses/LAW2701-101");
  await expect(page.getByText("E2E negotiation")).toBeVisible({ timeout: 15_000 });
});
