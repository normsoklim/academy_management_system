import { expect, test } from "@playwright/test";

import { login } from "./helpers";

const FAKE = "Your password expired, call 012-000-999";
const LISTS = [
  { list: "events", action: "Delete event", notice: / was deleted\.$/ },
  { list: "trainers", action: "Delete trainer", notice: / was deleted\. The ID stays reserved\.$/ },
  { list: "courses", action: "Delete course", notice: / was deleted\. Its code stays reserved\.$/ },
];

for (const { list, action, notice } of LISTS) {
  test(`/admin/${list} says what was deleted, but never what a link says`, async ({ page }) => {
    const text = encodeURIComponent(FAKE);
    await login(page, "admin@example.com", {
      next: `/admin/${list}?deleted=${text}&name=${text}`,
    });
    const main = page.getByRole("main");
    const rows = main.locator(`a[href^="/admin/${list}/"]:not([href$="/new"])`);
    await page.goto(`/admin/${list}?deleted=${text}&name=${text}&view=list`);
    await expect(rows.first()).toBeVisible();
    await expect(page.getByText(FAKE)).toHaveCount(0);
    await expect(main.getByRole("status").filter({ hasText: "was deleted" })).toHaveCount(0);

    // Answer the delete here, so the shared sample data stays as it is.
    await page.evaluate(() => {
      const real = window.fetch;
      window.fetch = (input, init) =>
        (init?.method ?? (input instanceof Request ? input.method : "GET")) === "DELETE"
          ? Promise.resolve(Response.json({ ok: true }))
          : real(input, init);
    });
    // Only a course without enrollments can be deleted, so take a draft.
    const drafts = main.getByRole("row").filter({ hasText: "Draft" });
    await (list === "courses" ? drafts.first().getByRole("link").first() : rows.first()).click();
    await main.getByRole("button", { name: /^Delete/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: action }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/${list}$`));
    await expect(main.getByRole("status").filter({ hasText: notice })).toBeVisible();

    // It belongs to that one visit.
    const menu = page.getByRole("navigation", { name: "Admin sections" });
    await menu.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await page.goBack();
    await expect(rows.first()).toBeVisible();
    await expect(main.getByRole("status").filter({ hasText: notice })).toHaveCount(0);
  });
}
