import { expect, test, type Page } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// Phase 3, on mocks (D58). Skipped unless NEXT_PUBLIC_FEATURE_LMS is on.
let restore: () => Promise<void>;
test.beforeEach(({ page }) => {
  restore = keepMockData(page);
});
test.afterEach(() => restore());

async function open(page: Page, email: string, path: string, heading: string) {
  await login(page, email, { next: path });
  const menu = page.getByRole("link", { name: "Online courses", exact: true });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await menu.count()) === 0, "LMS is off");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

test("a trainer edits a quiz question, saves it and still has it after a reload", async ({
  page,
}) => {
  await open(page, "trainer@example.com", "/admin/online-courses", "Online courses");
  await expect(page.getByRole("link", { name: /^Edit / })).toHaveCount(1);
  await page.getByRole("link", { name: /^Edit / }).click();
  await page.getByRole("button", { name: "Quiz", exact: true }).press("Enter");
  await expect(page).toHaveURL(/tab=quiz/);

  const question = page.getByRole("textbox", { name: "Question", exact: true });
  await question.fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Enter the question.")).toBeVisible();
  await expect(question).toBeFocused();
  await question.fill("What makes a prompt clear?");
  await expect(page.getByText("Unsaved changes")).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.reload();
  await expect(question).toHaveValue("What makes a prompt clear?");

  // The seeded video is still processing.
  await page.getByRole("button", { name: "Send for review" }).click();
  await page.getByLabel(/What changed/).fill("A clearer question");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("not ready");
});

test("a trainer renames a lesson, removes one and adds a quiz", async ({ page }) => {
  await open(page, "trainer@example.com", "/admin/online-courses", "Online courses");
  await page.getByRole("link", { name: /^Edit / }).click();
  const names = page.getByRole("textbox", { name: /^Name of step/ });
  await expect(names.first()).toBeVisible();
  const steps = await names.count();
  await names.first().fill("A better name");
  // The first lesson is the free preview, so the first remove button belongs to the second.
  const remove = page.getByRole("button", { name: /^Remove (?!this)/ });
  await expect(remove).toHaveCount(steps - 1);
  await remove.first().press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Remove" }).press("Enter");
  await expect(names).toHaveCount(steps - 1);
  await expect(page.getByRole("button", { name: "Add quiz" })).toBeFocused();
  await page.getByRole("button", { name: "Add quiz" }).press("Enter");
  await expect(names).toHaveCount(steps);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Enter a name.")).toBeVisible();
  await expect(names.last()).toBeFocused();
  await names.last().fill("Quick check");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.reload();
  await expect(names.first()).toHaveValue("A better name");
  await expect(names.last()).toHaveValue("Quick check");
});

test("Trainer Management sends a change back with a comment", async ({ page }) => {
  await open(page, "coordinator@example.com", "/admin/online-courses", "Online courses");
  await page.getByRole("button", { name: /^Send back/ }).press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Send back" }).click();
  await expect(dialog.getByText("Write a comment.")).toBeVisible();
  await dialog.getByLabel(/Comment/).fill("Please check the dates");
  await dialog.getByRole("button", { name: "Send back" }).click();
  await expect(page.getByText(/was sent back\.$/)).toBeFocused();
  await expect(page.getByText("Sent back: Please check the dates")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Send back/ })).toHaveCount(0);
});

test("staff read where learners stop", async ({ page }) => {
  await open(page, "admin@example.com", "/admin/online-courses/AI2601-201/results", "Results");
  await expect(
    page.getByRole("heading", { name: /^More people stop at .+ than anywhere else$/ }),
  ).toBeVisible();
  await page.getByText("Show as a table").press("Enter");
  await expect(page.getByRole("table", { name: "Quizzes" }).getByRole("row")).toHaveCount(5);
});

test("the Administrator extends and removes access with a reason", async ({ page }) => {
  await open(page, "admin@example.com", "/admin/course-access", "Course access");
  await page.getByRole("button", { name: /^Manage Tep Borey/ }).press("Enter");
  await expect(page.getByRole("heading", { name: "Tep Borey" })).toBeFocused();
  await page.getByRole("button", { name: "Extend by 30 days" }).click();
  await expect(page.getByText("Enter a reason.")).toBeVisible();
  await page.getByLabel(/Reason, kept in the log/).fill("Was ill for a month");
  await page.getByRole("button", { name: "Extend by 30 days" }).click();
  await expect(page.getByText(/^Tep Borey: .+ extended to/)).toBeFocused();

  await page.getByLabel(/Reason, kept in the log/).fill("Refund approved");
  await page.getByRole("button", { name: "Remove access" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Remove access" }).click();
  await expect(page.getByText(/^Tep Borey: access to .+ removed on/)).toBeFocused();
  await expect(page.getByRole("button", { name: "Extend by 30 days" })).toHaveCount(0);
});

test("the Administrator gives a student a course by hand", async ({ page }) => {
  await open(page, "admin@example.com", "/admin/course-access", "Course access");
  await page.getByRole("button", { name: "Give access" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Give access to a course" });
  const confirm = dialog.getByRole("button", { name: "Give access" });
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(dialog.getByText("Choose a student from the list.")).toBeVisible();
  // Without a date it is an error, not access for ever.
  await expect(dialog.getByText("Enter the last day, or tick No end date.")).toBeVisible();

  await dialog.getByLabel("Student").fill("CHAN Sopheak (STU-2026-00004)");
  await dialog.getByLabel("Course").selectOption({ label: "Tax Compliance Fundamentals for SMEs" });
  await dialog.getByLabel("No end date").check();
  await expect(dialog.getByLabel("Last day")).toBeDisabled();
  await dialog.getByLabel(/^Reason/).fill("Scholarship");
  await confirm.press("Enter");
  await expect(
    page.getByText(/^CHAN Sopheak can now watch Tax Compliance .+, with no end date\.$/),
  ).toBeFocused();
  await page.getByRole("button", { name: /^Manage CHAN Sopheak/ }).press("Enter");
  await expect(page.getByText("Given by the Academy")).toBeVisible();

  await page.getByRole("button", { name: "Give access" }).click();
  await dialog.getByLabel("Student").fill("STU-2026-00004");
  await dialog.getByLabel("Course").selectOption({ label: "Tax Compliance Fundamentals for SMEs" });
  await dialog.getByLabel("No end date").check();
  await dialog.getByLabel(/^Reason/).fill("Again");
  await confirm.click();
  await expect(dialog.getByText(/^This student already has the course/)).toBeVisible();
});

test("the Accountant cannot open the online course pages", async ({ page }) => {
  await login(page, "finance@example.com", { next: "/admin/payments" });
  for (const path of ["/admin/online-courses", "/admin/course-access"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(
      /Online courses|Course access/,
    );
  }
});

test("the reviewer sees every change, also one the note does not name", async ({ page }) => {
  await open(page, "admin@example.com", "/admin/online-courses", "Online courses");
  await page.getByRole("link", { name: "Edit Contract Basics for SMEs" }).click();
  await page.getByRole("button", { name: "Completion", exact: true }).click();
  await page.getByLabel(/^Academic Team approves each certificate/).click();
  await page.getByRole("button", { name: "Send for review" }).click();
  await page.getByLabel(/What changed/).fill("Small fixes");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto("/admin/online-courses");
  const law = page.getByRole("region", { name: /waiting for your review/ }).filter({
    hasText: "Small fixes",
  });
  await expect(law.getByRole("listitem")).toHaveText([
    "Certificates will be issued without approval by the Academic Team.",
  ]);
});

test("a trainer adds a file to a lesson and previews the course as a student", async ({ page }) => {
  await open(page, "trainer@example.com", "/admin/online-courses", "Online courses");
  await page.getByRole("link", { name: /^Edit / }).click();
  await page.getByRole("button", { name: "0 files for Writing a clear prompt" }).press("Enter");
  const dialog = page.getByRole("dialog");
  const file = dialog.getByLabel(/^File/);
  await file.setInputFiles({ name: "a.docm", mimeType: "", buffer: Buffer.from("x") });
  await dialog.getByLabel(/^Name learners see/).fill("Prompt checklist");
  await dialog.getByRole("button", { name: "Add file" }).click();
  await expect(dialog.getByText(/^Choose a PDF, Word/)).toBeVisible();
  await file.setInputFiles({
    name: "a.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("x"),
  });
  await dialog.getByRole("button", { name: "Add file" }).click();
  await expect(dialog.getByText("Prompt checklist", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Download Prompt checklist" }).click();
  await download;
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "1 file for Writing a clear prompt" }),
  ).toBeFocused();

  // Unsaved edits are saved before the preview opens.
  await page.getByLabel("Name of step 2").fill("Clear prompts");
  await page.getByRole("button", { name: "Preview as student" }).click();
  await expect(page.getByText(/^Preview of the saved draft/)).toBeVisible();
  const student: string[] = [];
  page.on("request", (r) => r.url().includes("/api/v1/me/online-courses") && student.push(r.url()));
  await page.getByRole("button", { name: /^Clear prompts/ }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clear prompts");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByRole("button", { name: /^Prompt checklist/ })).toBeVisible();
  await page.getByRole("button", { name: "Play" }).first().click();
  await expect(page.getByText(/^0:0[1-9] \//)).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  await page.getByRole("button", { name: /^Quiz: prompting/ }).click();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Question 2 of 5")).toBeVisible();
  expect(student).toEqual([]);
});

test("the Administrator sets the price and access of an online course", async ({ page }) => {
  const path = "/admin/online-courses/AI2601-201?tab=access";
  await open(page, "admin@example.com", path, "Practical AI for Everyday Work");
  const price = page.getByLabel("Price (USD)");
  await expect(price).toHaveValue("24.00");
  await price.fill("free");
  await page.getByRole("button", { name: "Save price and access" }).click();
  await expect(page.getByText(/^Enter a price from/)).toBeVisible();
  await expect(price).toBeFocused();

  await price.fill("35.5");
  await page.getByLabel("Open for").fill("90");
  await page.getByLabel("Days or months").selectOption("day");
  // Another tab does not lose what was typed.
  await page.getByRole("button", { name: "Completion", exact: true }).click();
  await expect(price).toBeHidden();
  await page.getByRole("button", { name: "Price and access", exact: true }).click();
  await expect(price).toHaveValue("35.5");
  await page.getByRole("button", { name: "Save price and access" }).press("Enter");
  await expect(page.getByText(/^Price and access saved/)).toBeVisible();
  await page.reload();
  await expect(price).toHaveValue("35.50");
  await expect(page.getByLabel("Days or months")).toHaveValue("day");
});

test("the Administrator creates a course, which starts hidden with an empty final quiz", async ({
  page,
}) => {
  await open(page, "admin@example.com", "/admin/online-courses", "Online courses");
  await page.getByRole("button", { name: "New course" }).press("Enter");
  const dialog = page.getByRole("dialog", { name: "New online course" });
  await dialog.getByRole("button", { name: "Create course" }).click();
  await expect(dialog.getByText("Choose a category.")).toBeVisible();

  await dialog.getByLabel(/^Title/).fill("Bookkeeping Basics");
  await dialog.getByLabel(/^Category/).selectOption("TAX");
  await dialog.getByLabel(/^Level/).selectOption("preliminary");
  await dialog.getByLabel(/^Language/).selectOption("en");
  await dialog.getByLabel(/^Description/).fill("A first look at bookkeeping.");
  await dialog.getByLabel(/^Price/).fill("18");
  await dialog.getByRole("button", { name: "Create course" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bookkeeping Basics");
  await expect(page.getByText("Not published yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Unpublish" })).toHaveCount(0);
  await page.getByRole("button", { name: "Quiz", exact: true }).click();
  await expect(page.getByText("This quiz has no questions yet.")).toBeVisible();
});

test("a trainer chooses another free lesson, and the old one can then be removed", async ({
  page,
}) => {
  await open(page, "trainer@example.com", "/admin/online-courses", "Online courses");
  await page.getByRole("link", { name: /^Edit / }).click();
  const free = page.getByLabel("Free lesson");
  const removeOld = page.getByRole("button", { name: "Remove What AI can and can't do" });
  await expect(free).toHaveValue("what-ai-can-and-cant-do");
  await expect(removeOld).toHaveCount(0);
  await free.selectOption({ label: "Writing a clear prompt" });
  await expect(removeOld).toBeVisible();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await page.reload();
  await expect(free).toHaveValue("writing-a-clear-prompt");
});

test("the Administrator sets the learning pass price, and students see it", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin/settings?tab=pricing" });
  await expect(page.getByRole("heading", { name: "Membership", exact: true })).toBeVisible();
  const change = page.getByRole("button", { name: "Change the learning pass price" });
  test.skip((await change.count()) === 0, "LMS is off");
  await expect(page.getByLabel("Learning pass per month (USD)")).toHaveValue("12.00");
  await change.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Learning pass price" });
  await dialog.getByRole("button", { name: "Save price" }).click();
  await expect(dialog.getByText("Enter a price above 0, such as 15.00.")).toBeVisible();
  await dialog.getByLabel("Monthly price (USD)").fill("14.50");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Phnom_Penh" });
  await dialog.getByLabel("Effective from").fill(today);
  await dialog.getByRole("button", { name: "Save price" }).click();
  await expect(dialog.getByText("Price saved.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(change).toBeFocused();
  await expect(page.getByLabel("Learning pass per month (USD)")).toHaveValue("14.50");

  await page.context().clearCookies();
  await login(page, "empty@example.com", { next: "/en/learn/pass" });
  await expect(page.getByText("$14.50").first()).toBeVisible();
});

test("Trainer Management unpublishes a course and publishes it again", async ({ page }) => {
  const path = "/admin/online-courses/AI2601-201";
  await open(page, "coordinator@example.com", path, "Practical AI for Everyday Work");
  await page.getByRole("button", { name: "Unpublish" }).press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Unpublish" }).click();
  await expect(dialog.getByText("Enter a reason.")).toBeVisible();
  await dialog.getByLabel(/^Reason/).fill("Out of date");
  await dialog.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByText("The course is unpublished.")).toBeFocused();

  // The public catalog no longer offers it.
  await page.goto("/en/courses?format=online_video");
  await expect(page.getByText("5 programs")).toBeVisible();
  await expect(page.getByRole("link", { name: /View course/ })).toHaveCount(5);
  await expect(page.getByRole("link", { name: /AI2601-201/ })).toHaveCount(0);

  await page.goto(path);
  await page.getByRole("button", { name: "Publish again" }).click();
  await dialog.getByLabel(/^Reason/).fill("Updated");
  await dialog.getByRole("button", { name: "Publish again" }).click();
  await expect(page.getByText("The course is published again.")).toBeFocused();
});
