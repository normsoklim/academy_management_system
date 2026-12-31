import { expect, test } from "@playwright/test";

// Node and browsers put different spaces in formatted dates. A mismatch makes React build the page
// again, and a click made at that moment is lost.
for (const path of [
  "/en/courses",
  "/km/courses",
  "/en/courses?view=list",
  "/km/courses?view=list",
]) {
  test(`${path} keeps the page the server sent`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // The page asks the API only after React has taken over.
    const asked = page.waitForResponse((r) => r.url().includes("/api/v1/"));
    await page.goto(path);
    await asked;
    expect(errors.filter((e) => /hydrat/i.test(e))).toEqual([]);
  });
}
