import { expect, test } from "@playwright/test";

// After a refresh the page glides to the top. Something disturbs it early in the glide, while it
// still moves slowly; what the visitor sees must keep moving a little each frame.
for (const disturbance of ["content loads above", "the page is busy"] as const) {
  test(`the glide after a refresh does not jerk when ${disturbance}`, async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("load");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(2000);
    await page.waitForTimeout(500); // the browser saves the position it restores after a refresh

    await page.addInitScript((kind) => {
      const tops: number[] = []; // of the footer on screen, from the frame of the disturbance on
      Object.assign(window, { tops });
      let highest = 0;
      const frame = () => {
        const footer = document.querySelector("footer");
        const main = document.getElementById("main-content");
        if (footer && main) {
          highest = Math.max(highest, window.scrollY);
          const top = footer.getBoundingClientRect().top;
          if (tops.length) tops.push(top);
          else if (highest > 2000 && window.scrollY < highest - 100) {
            tops.push(top);
            if (kind === "content loads above") {
              const block = document.createElement("div");
              block.style.cssText = "height:300px;flex:none";
              main.prepend(block);
            } else {
              const until = performance.now() + 400;
              while (performance.now() < until);
            }
          }
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }, disturbance);
    await page.reload();

    const tops = () => page.evaluate(() => (window as unknown as { tops: number[] }).tops);
    await expect.poll(async () => (await tops()).length).toBeGreaterThan(10);
    const seen = await tops();
    const moves = seen.slice(1, 6).map((top, i) => top - seen[i]);
    expect(Math.min(...moves)).toBeGreaterThan(-3);
    expect(Math.max(...moves)).toBeLessThan(150);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });
}
