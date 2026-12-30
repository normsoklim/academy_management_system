import { expect, test } from "@playwright/test";

import messages from "../src/messages/en.json";

const SEARCH = messages.Nav.searchLabel;

for (const width of [1280, 375]) {
  test(`Header search does not scroll the page at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en/about");
    const open = page.getByRole("banner").getByRole("button", { name: SEARCH, exact: true });
    await expect(open).toBeVisible();
    await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
    const scrolled = () => page.evaluate(() => Math.round(scrollY));
    await expect.poll(scrolled).toBe(900);

    // A raw mouse click: locator.click() may scroll the page itself.
    const box = (await open.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const input = page.getByRole("banner").getByRole("searchbox");
    await expect(input).toBeFocused();
    await page.waitForTimeout(500);
    expect.soft(await scrolled(), "after opening").toBe(900);

    await page.keyboard.type("tax", { delay: 50 });
    await page.waitForTimeout(500);
    expect.soft(await scrolled(), "after typing").toBe(900);

    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    await expect(page.locator("header form")).toHaveAttribute("inert");
    await page.waitForTimeout(500);
    expect.soft(await scrolled(), "after closing").toBe(900);
  });
}

test("Skip link and tabbing keep page content clear of the sticky header", async ({ page }) => {
  await page.goto("/en/courses");
  const link = page.locator("main a[href*='/courses/']").nth(6);
  await expect(link).toBeVisible();
  // Put the link above the visible area, then focus it: it must land below the header.
  await link.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().bottom + scrollY + 50 }));
  await link.focus();
  const header = await page.getByRole("banner").boundingBox();
  await expect
    .poll(async () => (await link.boundingBox())!.y)
    .toBeGreaterThanOrEqual(header!.y + header!.height);
});
