import { expect, test } from "@playwright/test";

test("the glide to the top after a refresh does not jerk when content loads above", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("load");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2000);
  await page.waitForTimeout(500); // the browser saves the position it restores after a refresh

  await page.addInitScript(() => {
    const tops: number[] = [];
    Object.assign(window, { tops });
    let start = 0;
    const frame = () => {
      const footer = document.querySelector("footer");
      const main = document.getElementById("main-content");
      if (footer && main) {
        start = Math.max(start, window.scrollY);
        // Once the glide is under way, a block loads above the visitor.
        if (!tops.length && start > 2000 && window.scrollY < start - 100) {
          const block = document.createElement("div");
          block.style.cssText = "height:300px;flex:none";
          main.prepend(block);
          tops.push(footer.getBoundingClientRect().top - 300);
        } else if (tops.length) tops.push(footer.getBoundingClientRect().top);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  await page.reload();

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2000);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops);
  expect(tops.length).toBeGreaterThan(10);
  // Gliding up moves the footer down the screen, a little each frame: never back, never in a leap.
  const moves = tops.slice(1, 6).map((top, i) => top - tops[i]);
  expect(Math.min(...moves)).toBeGreaterThan(-3);
  expect(Math.max(...moves)).toBeLessThan(150);
});
