import { expect, test } from "@playwright/test";

for (const width of [375, 1280]) {
  test(`the logo goes back to the top of Home at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en");
    await page.waitForLoadState("networkidle");
    const logo = page.getByRole("banner").getByRole("link", { name: /home/i }).first();
    const scrollY = () => page.evaluate(() => window.scrollY);
    for (const open of [() => logo.click(), () => logo.press("Enter")]) {
      await page.evaluate(() => window.scrollTo(0, 1500));
      await expect.poll(scrollY).toBeGreaterThan(1000);
      await open();
      await expect.poll(scrollY).toBe(0);
    }

    // From another page it opens Home at the top.
    await page.goto("/en/about");
    await page.evaluate(() => window.scrollTo(0, 600));
    await logo.click();
    await expect(page).toHaveURL(/\/en$/);
    await expect.poll(scrollY).toBe(0);
  });
}

/** Every scroll position from now on, to tell a glide from a jump. */
const record = () => {
  const seen: number[] = [];
  Object.assign(window, { seen });
  addEventListener("scroll", () => seen.push(window.scrollY));
};
const between = () =>
  (window as unknown as { seen: number[] }).seen.filter((y) => y > 0 && y < 1500).length;

for (const path of ["/en", "/en/about"]) {
  test(`a refresh of ${path} glides to the top`, async ({ page }) => {
    await page.addInitScript(record);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
    await page.reload();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.evaluate(between)).toBeGreaterThan(3);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("Back keeps the place on the page, and less motion means no animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.getByRole("banner").locator('a[href$="/contact"]').first().click();
  await expect(page).toHaveURL(/\/contact/);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);

  await page.evaluate(() => window.scrollTo(0, 1500));
  await page.evaluate(record);
  await page.getByRole("banner").getByRole("link", { name: /home/i }).first().click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.evaluate(between)).toBe(0);
});

test("the glide is slow, and stops when the visitor scrolls", async ({ page }) => {
  await page.goto("/en");
  await page.waitForLoadState("networkidle");
  const scrollY = () => page.evaluate(() => window.scrollY);
  const logo = page.getByRole("banner").getByRole("link", { name: /home/i }).first();

  await page.evaluate(() => window.scrollTo(0, 1500));
  await logo.click();
  const start = Date.now();
  await expect.poll(scrollY, { intervals: [50] }).toBe(0);
  expect(Date.now() - start).toBeGreaterThan(1000);
  await page.waitForTimeout(300); // the last frames move less than a pixel

  await page.evaluate(() => window.scrollTo(0, 1500));
  await logo.evaluate((el: HTMLElement) => el.click());
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 200);
  await page.waitForTimeout(1500);
  expect(await scrollY()).toBeGreaterThan(500);
});
