import { expect, test } from "@playwright/test";

import { login } from "./helpers";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==",
  "base64",
);

test("a student uploads a profile picture, keeps it after a reload and removes it", async ({
  page,
}) => {
  // A new account each time, so a run that stopped halfway leaves nothing behind.
  await login(page, `photo.${Date.now()}@example.com`, { next: "/en/account" });
  const input = page.locator("#profile-photo");
  await expect(input).toBeAttached({ timeout: 15_000 });
  const pictures = page.locator('img[src^="/dev/mock-uploads/"]');
  await expect(pictures).toHaveCount(0);

  await input.setInputFiles({ name: "a.pdf", mimeType: "application/pdf", buffer: png });
  await expect(page.getByText("Choose a JPEG, PNG or WebP image.")).toBeVisible();

  // A picture that could not be saved keeps the old state and can be tried again.
  const me = { name: "me.png", mimeType: "image/png", buffer: png };
  await page.evaluate(() => {
    const send = window.fetch;
    window.fetch = (url, init) => {
      if (init?.method !== "PUT" || !String(url).startsWith("/dev/mock-uploads/"))
        return send(url, init);
      window.fetch = send;
      return Promise.resolve(new Response(null, { status: 401 }));
    };
  });
  await input.focus();
  await input.setInputFiles(me);
  await expect(page.getByText("Your picture could not be saved. Try again.")).toBeVisible();
  await expect(input).toBeFocused();

  // Text typed in the form below stays, because the picture is saved on its own.
  await page.locator("#profile-position").fill("Not saved yet");
  await input.setInputFiles(me);
  await expect(page.getByText("Your picture is saved.")).toBeVisible();
  await expect(page.locator("#profile-position")).toHaveValue("Not saved yet");
  // The form, the card beside it and the site header.
  await expect(pictures).toHaveCount(3);

  await page.reload();
  await expect(pictures).toHaveCount(3, { timeout: 15_000 });
  expect(await pictures.first().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

  await page.getByRole("button", { name: "Remove picture" }).press("Enter");
  await expect(page.getByText("Your picture is removed.")).toBeVisible();
  await expect(pictures).toHaveCount(0);
  await expect(input).toBeFocused();
});
