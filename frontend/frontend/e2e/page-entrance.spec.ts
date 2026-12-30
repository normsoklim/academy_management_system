import { expect, test, type Page } from "@playwright/test";

/** Records the title of the new page, from the first frame that shows a new address. */
const watch = (page: Page) =>
  page.evaluate(() => {
    const start = location.pathname;
    const seen: { opacity: number; moving: number }[] = [];
    (window as unknown as { seen: typeof seen }).seen = seen;
    const frame = () => {
      const main = document.getElementById("main-content")!;
      const title = [...main.querySelectorAll("h1")].find((el) => el.offsetHeight > 0);
      if (location.pathname !== start && title)
        seen.push({
          opacity: Number(getComputedStyle(title).opacity),
          moving: main.getAnimations({ subtree: true }).filter((a) => a.playState === "running")
            .length,
        });
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
const result = async (page: Page) => {
  await page.waitForTimeout(2200);
  return page.evaluate(
    () => (window as unknown as { seen: { opacity: number; moving: number }[] }).seen,
  );
};

const open = async (page: Page) => {
  await page.goto("/en");
  await expect(page.getByRole("banner").getByRole("link", { name: "Login" })).toBeVisible();
  await watch(page);
  await page.getByRole("main").locator('a[href="/en/courses"]').first().click();
  await expect(page).toHaveURL(/\/en\/courses/);
  return result(page);
};

test("the blocks of a page opened from another page rise into place", async ({ page }) => {
  const frames = await open(page);
  // Hidden from the first frame, so the page never flashes.
  expect(frames[0].opacity).toBeLessThan(0.3);
  expect(Math.max(...frames.map((f) => f.moving))).toBeGreaterThan(4);
  // Nothing stays hidden or moving.
  expect(frames.at(-1)).toEqual({ opacity: 1, moving: 0 });

  await watch(page);
  await page.goBack();
  expect((await result(page))[0].opacity).toBeLessThan(0.3);
});

test("nothing moves for people who ask for less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const frames = await open(page);
  expect(frames.every((f) => f.opacity === 1)).toBe(true);
});
