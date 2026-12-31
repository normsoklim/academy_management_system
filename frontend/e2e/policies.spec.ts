import { expect, test } from "@playwright/test";

const PAGES = [
  { link: "Privacy Policy", path: "/en/privacy" },
  { link: "Terms and Conditions", path: "/en/terms" },
  { link: "Refund Policy", path: "/en/refunds" },
];

for (const width of [375, 1280]) {
  test(`the footer opens every policy page at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en/contact");
    for (const { link, path } of PAGES) {
      const footer = page.getByRole("contentinfo");
      await footer.getByRole("link", { name: link }).press("Enter");
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.getByRole("heading", { level: 1 })).toContainText(link);
      await expect(page.getByRole("note")).toContainText("draft");
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      const overflow = () =>
        page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
      expect(await overflow()).toBe(0);
    }
  });
}
