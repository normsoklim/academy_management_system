import { expect, type Page } from "@playwright/test";

/** Signs in through the real login page. The mock API accepts password123 for any account. */
export async function login(
  page: Page,
  email: string,
  options: { next?: string; password?: string } = {},
) {
  const { next, password = "password123" } = options;
  const query = next ? `?next=${encodeURIComponent(next)}` : "";
  await page.goto(`/en/login${query}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 15_000 });
  await expect(page).not.toHaveURL(/\/login/);
}

/**
 * Remembers the Phase 2 mock data the page touches, so a test that changes it can put it back
 * and be run again. Call it before the first page load; the first value seen is the one restored.
 */
export function keepMockData(page: Page) {
  const before = new Map<string, Promise<unknown>>();
  page.on("response", (response) => {
    const url = response.url();
    if (!url.includes("/dev/mock-phase2?") || response.request().method() !== "GET") return;
    if (!before.has(url))
      before.set(
        url,
        response.json().then(
          (body: { value: unknown }) => body.value,
          // The page moved on before the body was read: the next read comes before any change.
          () => void before.delete(url),
        ),
      );
  });
  return async () => {
    for (const [url, saved] of before) {
      const value = await saved;
      if (value !== undefined) await page.request.put(url, { data: { value } });
    }
  };
}
