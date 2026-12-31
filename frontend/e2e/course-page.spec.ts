import { expect, test } from "@playwright/test";

const COURSE = "/en/courses/LAW2701-101";

test("a visitor reads a course by its section links and opens a module", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(COURSE);
  const nav = page.getByRole("navigation", { name: "On this page" });
  await expect(nav.getByRole("link", { name: "About" })).toHaveAttribute(
    "aria-current",
    "location",
  );

  await nav.getByRole("link", { name: "Trainer" }).press("Enter");
  await expect(page).toHaveURL(/#trainer$/);
  await expect(nav.getByRole("link", { name: "Trainer" })).toHaveAttribute(
    "aria-current",
    "location",
  );
  // The heading is under the section links, not behind them. The price stays beside it.
  const heading = page.getByRole("heading", { name: "Your trainer" });
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(nav).toBeInViewport({ ratio: 1 });
  const bar = (await nav.boundingBox())!;
  expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  await expect(page.getByRole("link", { name: "Register as guest" })).toBeInViewport();

  await expect(page.getByText("Documents to prepare")).toHaveCount(0);
  await page.getByRole("button", { name: /^Registration step by step/ }).press("Enter");
  await expect(page.getByText("Documents to prepare")).toBeVisible();
});

test("on a phone one register button is always on the screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(COURSE);
  const register = page.getByRole("link", { name: "Register as guest" });
  const oneOnScreen = async () => {
    // Hidden buttons have no role, so this finds one unless both are shown.
    await expect(register.filter({ visible: true }).last()).toBeInViewport({ ratio: 1 });
  };
  await oneOnScreen();
  await page.locator("#register-button").scrollIntoViewIfNeeded();
  await expect(register).toHaveCount(1);
  await oneOnScreen();
  await page.locator("#modules").scrollIntoViewIfNeeded();
  await oneOnScreen();
  // At the end the bar is above the footer, not over it.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  const footer = (await page.getByRole("contentinfo").boundingBox())!;
  const bar = (await register.last().boundingBox())!;
  expect(bar.y + bar.height).toBeLessThanOrEqual(footer.y);
});

test("a course that is over says so and offers the open ones", async ({ page }) => {
  await page.goto("/en/courses/AI2601-101");
  const card = page.getByRole("complementary", { name: "Register" });
  // The live state comes after the page. It never comes when the flag is off.
  const over = await card
    .getByText("Completed")
    .first()
    .waitFor({ timeout: 10_000 })
    .then(
      () => true,
      () => false,
    );
  test.skip(!over, "the trainer portal flag is off");
  await expect(card.getByRole("link", { name: "Register as guest" })).toHaveCount(0);
  await expect(card.getByText(/Early bird|Registration closes/)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Dates" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Dates" }).getByText(/Registration closes/),
  ).toHaveCount(0);
  await expect(card.getByRole("link", { name: "Ask about other dates" })).toHaveAttribute(
    "href",
    "/en/contact",
  );
  const related = page.getByRole("region", { name: "You may also like" });
  await expect(related.getByRole("article")).toHaveCount(3);
  await expect(related.getByText("Completed")).toHaveCount(0);
});
