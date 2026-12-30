import { expect, test, type Page } from "@playwright/test";

import { login } from "./helpers";

/** Answers one API path itself until `window.broken` is cleared. "offline" drops the request. */
async function breakApi(page: Page, path: string, how: number | "offline") {
  await page.evaluate(
    ([path, how]) => {
      const real = window.fetch;
      const w = window as unknown as { broken: boolean };
      w.broken = true;
      window.fetch = (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        if (!w.broken || !url.includes(path as string)) return real(input, init);
        return how === "offline"
          ? Promise.reject(new TypeError("Failed to fetch"))
          : Promise.resolve(new Response("{}", { status: how as number }));
      };
    },
    [path, how] as const,
  );
}
const repair = (page: Page) =>
  page.evaluate(() => ((window as unknown as { broken: boolean }).broken = false));

const FAILED = "You are still signed in";

for (const how of [503, 429, "offline"] as const) {
  test(`a student stays signed in on screen when logout fails (${how})`, async ({ page }) => {
    await login(page, "student@example.com", { next: "/en/account" });
    const chip = page.getByRole("banner").getByRole("button", { name: /SOK Malis/ });
    const logout = async () => {
      await chip.click();
      await page.getByRole("menuitem", { name: "Log out" }).click();
    };
    await expect(chip).toBeVisible();
    await breakApi(page, "/api/v1/auth/logout", how);
    await logout();
    await expect(page.getByRole("alert").filter({ hasText: FAILED })).toBeVisible();
    await expect(chip).toBeVisible();
    await expect(page).toHaveURL(/\/en\/account$/);

    await repair(page);
    await logout();
    await expect(page.getByRole("banner").getByRole("link", { name: "Login" })).toBeVisible();
    await page.goto("/en/account");
    await expect(page).toHaveURL(/\/login/);
  });
}

test("on a phone the menu closes and the message shows", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await login(page, "student@example.com", { next: "/en/account" });
  await expect(page.getByRole("heading", { name: "Profile details" })).toBeVisible();
  await breakApi(page, "/api/v1/auth/logout", 503);
  await page.getByRole("banner").getByRole("button").last().click();
  await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const message = page.getByRole("alert").filter({ hasText: FAILED });
  await expect(message).toBeInViewport({ ratio: 1 });
  await message.getByRole("button", { name: "Dismiss" }).click();
  await expect(message).toHaveCount(0);
});

test("on a phone the staff menu closes and the message shows", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await login(page, "admin@example.com", { next: "/admin" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await breakApi(page, "/api/v1/auth/logout", 503);
  await page.getByRole("banner").getByRole("button").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const message = page.getByRole("alert").filter({ hasText: FAILED });
  await expect(message).toBeInViewport({ ratio: 1 });
  await message.getByRole("button", { name: "Dismiss" }).click();
  await expect(message).toHaveCount(0);
});

test("a failed logout in the portal keeps the warning about unsaved work", async ({ page }) => {
  await login(page, "coordinator@example.com", { next: "/admin/batches/crs-2026-00002" });
  const sessions = page.getByRole("list", { name: "Sessions" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(1500);
  test.skip((await sessions.count()) === 0, "the trainer portal flag is off");
  await sessions.getByRole("button").first().click();
  await page
    .getByRole("group", { name: "TEP Vuthy" })
    .getByRole("button", { name: "Late" })
    .click();
  await breakApi(page, "/api/v1/auth/logout", 503);

  let asked = 0;
  page.on("dialog", (dialog) => {
    asked += 1;
    // Agrees to log out, then refuses to lose the marks.
    void (asked === 1 ? dialog.accept() : dialog.dismiss());
  });
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByRole("alert").filter({ hasText: FAILED })).toBeVisible();
  await page.getByRole("button", { name: /^People/ }).click();
  await page.getByRole("link", { name: "Students" }).click();
  await expect.poll(() => asked).toBe(2);
  await expect(page).toHaveURL(/\/admin\/batches\/crs-2026-00002/);
});

test("the header does not offer Login when the API is down", async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) =>
      (input instanceof Request ? input.url : String(input)).includes("/api/v1/auth/me")
        ? Promise.resolve(new Response("{}", { status: 503 }))
        : real(input, init);
  });
  await page.goto("/en");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "My account" })).toBeVisible();
  await expect(header.getByRole("link", { name: "Login" })).toHaveCount(0);
  for (const path of ["/en/enroll", "/en/courses/AI2602-101"]) {
    await page.goto(path);
    await expect(header.getByRole("link", { name: "My account" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /log ?in/i })).toHaveCount(0);
  }
});

test("a second click on Log out does not report a failure", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // The first request is slow; a second one would fail.
  const calls = await page.evaluateHandle(() => {
    const real = window.fetch;
    const calls: string[] = [];
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (!url.includes("/api/v1/auth/logout")) return real(input, init);
      calls.push(url);
      if (calls.length > 1) return new Response("{}", { status: 429 });
      await new Promise((done) => setTimeout(done, 1000));
      return new Response("{}", { status: 503 });
    };
    return calls;
  });
  const logout = page.getByRole("button", { name: "Log out" });
  const message = page.getByRole("alert").filter({ hasText: FAILED });
  await logout.dblclick();
  await expect(message).toBeVisible();
  expect(await calls.evaluate((list) => list.length)).toBe(1);
  // After a failure the button works again.
  await logout.click();
  await expect.poll(() => calls.evaluate((list) => list.length)).toBe(2);
});

test("a page the browser brings back with its data loads again", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.context().clearCookies();
  // Playwright turns the browser's own page cache off, so send the event it would send.
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await expect(page).toHaveURL(/\/login/);
});

test("Log out still works after the visitor stops the page load", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // A request cut off by the stop is sent again, and its 401 would open the login page.
  await page.waitForLoadState("networkidle");
  // Stop the first page load, as the browser's stop button would.
  await page.evaluate(() =>
    window.addEventListener("beforeunload", () => setTimeout(() => window.stop()), { once: true }),
  );
  const answered = page.waitForResponse("**/api/v1/auth/logout");
  const logout = page.getByRole("button", { name: "Log out" });
  await logout.click();
  await answered;
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/\/admin$/);
  await logout.click();
  await expect(page).toHaveURL(/\/en$/);
});
