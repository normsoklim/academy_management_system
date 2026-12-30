import { expect, test, type Page } from "@playwright/test";

import { login } from "./helpers";

const WELCOME = /^Welcome back/;

async function skipWithoutMembership(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const tabs = page.getByRole("navigation", { name: /account/i });
  test.skip((await tabs.getByText("Membership").count()) === 0, "the membership flag is off");
}

// Home shows an active member their own page; everyone else keeps the public one.
test("a member sees their own Home", async ({ page }) => {
  await login(page, "nhem.dalin@example.com", { next: "/en/account" });
  await skipWithoutMembership(page);

  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(WELCOME);
  await expect(page.getByText("Active member")).toBeVisible();
  await expect(page.getByText(/^STU-/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your upcoming courses." })).toBeVisible();
  const prices = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Next courses at your member price." }) });
  await expect(prices.getByRole("listitem")).toHaveCount(3);
  await expect(prices.getByText("Member price", { exact: true }).first()).toBeVisible();

  await page.getByRole("link", { name: "Manage membership" }).press("Enter");
  await expect(page).toHaveURL(/\/en\/account\/membership$/);
});

test("a member whose data cannot be loaded can try again", async ({ page }) => {
  await login(page, "nhem.dalin@example.com", { next: "/en/account" });
  await skipWithoutMembership(page);
  // The mock service worker answers before page.route would, so the failure is made in the page.
  await page.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      const fail = url.endsWith("/api/v1/me/enrollments") && !("backOnline" in window);
      return fail ? Promise.resolve(new Response("{}", { status: 500 })) : real(input, init);
    };
  });
  await page.goto("/en");
  const error = page.getByText("We could not load your enrollments");
  await expect(error).toBeVisible();
  await page.evaluate(() => Object.assign(window, { backOnline: true }));
  await page.getByRole("button", { name: "Try again" }).press("Enter");
  await expect(error).toHaveCount(0);
});

test("Home stops showing the member's details after a logout in another tab", async ({ page }) => {
  await login(page, "nhem.dalin@example.com", { next: "/en/account" });
  await skipWithoutMembership(page);
  await page.goto("/en");
  await expect(page.getByText(/^STU-/)).toBeVisible();
  // Straight to the API, so this tab is not told, as when another tab logs out.
  const status = await page.evaluate(() =>
    fetch("/api/v1/auth/logout", { method: "POST", body: "{}" }).then((r) => r.status),
  );
  expect(status).toBeLessThan(300);
  await page.getByRole("banner").getByRole("link", { name: "Contact" }).click();
  await expect(page).toHaveURL(/\/en\/contact$/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Grow your legal career/);
  await expect(page.getByText(/^STU-/)).toHaveCount(0);
});

test("Home never flashes the other look, from login to logout", async ({ page }) => {
  // Watches every frame from the first one, and holds back the answer about who is signed in.
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const watch = () => {
      for (const h of document.querySelectorAll<HTMLElement>("main h1"))
        if (h.offsetHeight > 0 && seen.at(-1) !== h.innerText) seen.push(h.innerText);
      requestAnimationFrame(watch);
    };
    watch();
    const real = window.fetch;
    window.fetch = async (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.endsWith("/api/v1/auth/me")) await new Promise((done) => setTimeout(done, 1500));
      return real(input, init);
    };
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  const title = page.getByRole("heading", { level: 1 });

  await login(page, "nhem.dalin@example.com"); // lands on Home, in a browser with no note yet
  await page.waitForLoadState();
  test.skip(
    (await page.evaluate(() => localStorage.getItem("aa_member"))) === null,
    "the membership flag is off",
  );
  await expect(title).toContainText("Malis");
  const member = await seen();
  expect(member.length).toBeGreaterThan(1); // the placeholder first, then the name
  expect(member.filter((text) => !text.startsWith("Welcome"))).toEqual([]);

  await page
    .getByRole("banner")
    .getByRole("button", { name: /Member$/ })
    .press("Enter");
  await page.getByRole("menuitem", { name: "Log out" }).press("Enter");
  await expect(page.getByRole("banner").getByRole("link", { name: "Login" })).toBeVisible();
  expect((await seen()).filter((text) => text.startsWith("Welcome"))).toEqual([]);
});

test("a failed membership check shows the public Home, not endless placeholders", async ({
  page,
}) => {
  await login(page, "nhem.dalin@example.com", { next: "/en/account" });
  await skipWithoutMembership(page);
  // The header asks first, then Home. Only Home's answer fails.
  await page.addInitScript(() => {
    let asked = 0;
    const real = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      const home = url.endsWith("/api/v1/memberships") && ++asked === 2;
      return home ? Promise.resolve(new Response("{}", { status: 500 })) : real(input, init);
    };
  });
  await page.goto("/en");
  await expect(page.getByRole("banner").getByRole("button", { name: /Member$/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Grow your legal career/);
});

for (const [who, email] of [
  ["a guest", null],
  ["an expired member", "pich.rathana@example.com"],
  ["staff", "finance@example.com"],
] as const) {
  test(`${who} keeps the public Home`, async ({ page }) => {
    if (email) await login(page, email);
    const known =
      email === "pich.rathana@example.com" ? "**/api/v1/memberships" : "**/api/v1/auth/me";
    const answered = page.waitForResponse(known, { timeout: 8_000 }).catch(() => undefined);
    await page.goto("/en");
    await answered;
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Grow your legal career/);
    await expect(page.getByRole("heading", { level: 1, name: WELCOME })).toHaveCount(0);
  });
}
