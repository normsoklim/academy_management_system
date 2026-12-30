import { expect, test, type Page } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// P2.6-01 on sample data: prices, payment, bank transfer, refund, and attendance to certificate.
// Group registration is in group-registration.spec.ts, a plain KHQR payment in checkout.spec.ts.
// They need every Phase 2 flag. The backend sandbox run stays open until the API exists.

/** The sample promotions run around this day, so the prices do not depend on when the test runs. */
const SAMPLE_DAY = "2026-12-23T10:00:00+07:00";

async function openEnroll(page: Page, course: string) {
  await page.goto(`/en/enroll?course=${course}`);
  await expect(page.locator("#enroll-courseCode")).toHaveValue(course);
  // The group link shows only when promotions and payments are on.
  test.skip(
    (await page.getByRole("link", { name: /group/i }).count()) === 0,
    "the promotions or payments flag is off",
  );
}

async function enrollAndOpenCheckout(page: Page, name: string, email: string) {
  await page.locator("#enroll-name").fill(name);
  await page.locator("#enroll-email").fill(email);
  await page.locator("#enroll-phone").fill("012-000-781");
  await page.getByRole("button", { name: "Save my seat" }).click();
  await expect(page.getByRole("heading", { name: "Pay to confirm your seat" })).toBeVisible({
    timeout: 15_000,
  });
  await page.getByRole("link", { name: "Pay now" }).click();
  await expect(page).toHaveURL(/\/en\/checkout\/[^/]+$/);
}

/** The value next to a price label, such as "Total". */
const amount = (page: Page, label: string | RegExp) =>
  page
    .locator("dl > div")
    .filter({ has: page.locator("dt", { hasText: label }) })
    .locator("dd")
    .first();

async function openPayment(page: Page, email: string) {
  await login(page, "finance@example.com", { next: `/admin/payments?q=${email}` });
  return page.getByRole("region", { name: "Courses" }).getByRole("link").first();
}

test.describe("prices", () => {
  test.beforeEach(({ page }) => page.clock.setFixedTime(SAMPLE_DAY));

  test("early bird: the form and the checkout show the same price", async ({ page }) => {
    await openEnroll(page, "LAW2701-101");
    await expect(amount(page, "January early bird (20%)")).toHaveText("−$9.00");
    await expect(amount(page, /^Total/)).toHaveText("$36.00");
    await enrollAndOpenCheckout(page, "E2E Early", `early.${Date.now()}@example.com`);
    await expect(amount(page, /^Total/)).toHaveText("$36.00");
  });

  test("a member pays 10% less, and a guest does not", async ({ page }) => {
    await openEnroll(page, "TAX2701-101");
    await expect(page.getByText("$35").first()).toBeVisible();
    await expect(page.getByText(/^Member benefit \(10%\)/)).toHaveCount(0);

    await login(page, "nhem.dalin@example.com", { next: "/en/enroll?course=TAX2701-101" });
    await expect(amount(page, "Member benefit (10%)")).toHaveText("−$3.50", { timeout: 15_000 });
    await expect(amount(page, /^Total/)).toHaveText("$31.50");
  });

  test("buy 1 get 1: the second course is free", async ({ page }) => {
    await openEnroll(page, "HR2701-101");
    await page.locator("#enroll-freeCourse").selectOption("IT2701-101");
    await expect(amount(page, "HR Buy 1 Get 1")).toHaveText("−$30.00");
    await expect(amount(page, /^Total/)).toHaveText("$30.00");
    await enrollAndOpenCheckout(page, "E2E Bogo", `bogo.${Date.now()}@example.com`);
    await expect(amount(page, /^Total/)).toHaveText("$30.00");
  });
});

test("KHQR payment, then the Accountant refunds it and the seat is cancelled", async ({ page }) => {
  const email = `refund.${Date.now()}@example.com`;
  await openEnroll(page, "AI2701-201");
  await enrollAndOpenCheckout(page, "E2E Refund", email);
  await page.getByRole("button", { name: "Show QR code" }).click();
  await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible({
    timeout: 25_000,
  });

  await (await openPayment(page, email)).click();
  await page.getByRole("button", { name: /^Refund/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("#refund-amount")).not.toHaveValue("");
  await dialog.locator("#refund-reason").fill("E2E refund");
  await dialog.locator("#refund-method").selectOption("manual");
  await dialog.locator("#refund-reference").fill("TRF-E2E-REFUND");
  await dialog.getByRole("button", { name: "Make refund" }).click();
  await expect(dialog).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText("Refunded", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Cancelled", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Refund/ })).toHaveCount(0);
});

test("bank transfer: the seat waits until the Accountant verifies it", async ({ page }) => {
  const email = `verify.${Date.now()}@example.com`;
  await openEnroll(page, "AI2701-201");
  await enrollAndOpenCheckout(page, "E2E Verify", email);
  const checkout = page.url();
  await page.getByRole("radio", { name: /Bank transfer/ }).check();
  await page.getByRole("button", { name: "Show bank details" }).click();
  await page.locator("#transfer-reference").fill("TRF-E2E-2");
  await page.locator("#transfer-proof").setInputFiles({
    name: "proof.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 demo"),
  });
  await page.getByRole("button", { name: "Send for checking" }).click();
  await expect(page.getByRole("heading", { name: "We are checking your transfer" })).toBeVisible({
    timeout: 15_000,
  });

  await openPayment(page, email);
  await page.getByRole("button", { name: /^Mark verified/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mark verified" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });

  await page.goto(checkout);
  await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible({
    timeout: 15_000,
  });
});

test("attendance and a result make a student ready; the certificate checks as Valid, then Revoked", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const restore = keepMockData(page);
  const student = "TEP Vuthy";
  const batch = "/admin/my-batches/crs-2026-00001";
  const issue = page.getByRole("button", { name: `Issue certificate to ${student}` });
  const asAdmin = async () => {
    await page.context().clearCookies();
    await login(page, "admin@example.com", { next: "/admin/certificates" });
    await expect(page.getByRole("button", { name: /^Issue certificate to/ }).first()).toBeVisible({
      timeout: 15_000,
    });
  };
  const asTrainer = async () => {
    await page.context().clearCookies();
    await login(page, "trainer@example.com", { next: batch });
  };
  const markFirstSession = async (status: "Absent" | "Present") => {
    await page.getByRole("list", { name: "Sessions" }).getByRole("button").first().click();
    await page.getByRole("group", { name: student }).getByRole("button", { name: status }).click();
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByText("Attendance saved.")).toBeVisible({ timeout: 15_000 });
  };
  const check = async (number: string, status: "Valid" | "Revoked") => {
    await page.goto(`/en/verify?number=${number}`);
    await expect(page.getByRole("heading", { name: status, exact: true })).toBeVisible({
      timeout: 15_000,
    });
  };

  await page.goto("/en/verify");
  test.skip(
    (await page.getByRole("heading", { level: 1, name: "Check a certificate" }).count()) === 0,
    "the certificates flag is off",
  );

  try {
    // Passed, but absent for one of two sessions: below the minimum.
    await asTrainer();
    await markFirstSession("Absent");
    await page.getByRole("combobox", { name: student }).selectOption("pass");
    await page.getByRole("button", { name: "Save results" }).click();
    await expect(page.getByText("Results saved.")).toBeVisible({ timeout: 15_000 });
    await asAdmin();
    await expect(issue).toHaveCount(0);

    await asTrainer();
    await markFirstSession("Present");
    await asAdmin();
    await issue.click();
    await page.getByRole("dialog").getByRole("button", { name: "Issue certificate" }).click();
    const notice = page.getByRole("status").filter({ hasText: "Issued certificate" });
    await expect(notice).toBeVisible({ timeout: 15_000 });
    const number = (await notice.innerText()).match(/CERT-\d{4}-\d{5}/)![0];
    await check(number, "Valid");

    await page.goto("/admin/certificates");
    await page.getByRole("button", { name: `Revoke ${number}` }).click();
    await page.getByRole("dialog").getByRole("textbox").fill("E2E: wrong name");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^Revoke/ })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    await check(number, "Revoked");
  } finally {
    await restore();
  }
});

// P2.5-01, P2.5-02: Trainer Management marks for a trainer who could not, on the batch page.
test("Trainer Management corrects attendance and enters a result on the batch page", async ({
  page,
}) => {
  const restore = keepMockData(page);
  const student = "TEP Vuthy";
  await login(page, "coordinator@example.com", { next: "/admin/batches/crs-2026-00001" });
  const marks = page.getByRole("heading", { name: "Attendance", exact: true });
  await expect(marks.or(page.getByText("You cannot open this page"))).toBeVisible({
    timeout: 15_000,
  });
  test.skip((await marks.count()) === 0, "the trainer portal flag is off");

  try {
    const summary = page
      .getByRole("table", { name: "Attendance by student" })
      .getByRole("row")
      .filter({ hasText: student });
    await expect(summary).toContainText("100%");
    await page.getByRole("list", { name: "Sessions" }).getByRole("button").first().click();
    await page
      .getByRole("group", { name: student })
      .getByRole("button", { name: "Absent" })
      .click();
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByText("Attendance saved.")).toBeFocused({ timeout: 15_000 });
    // The rates below follow without a reload.
    await expect(summary.filter({ hasText: "50%" })).toBeVisible({ timeout: 15_000 });

    await page.getByRole("combobox", { name: student }).selectOption("pass");
    await page.getByRole("button", { name: "Save results" }).click();
    await expect(page.getByText("Results saved.")).toBeFocused({ timeout: 15_000 });
    await expect(page.getByText("Attendance and results can still be corrected.")).toBeVisible();
  } finally {
    await restore();
  }
});

test("Cancelling a student on the batch page keeps the unsaved marks of the others", async ({
  page,
}) => {
  const restore = keepMockData(page);
  const store = "/dev/mock-registrations";
  await login(page, "coordinator@example.com", { next: "/admin/batches/crs-2026-00002" });
  const marks = page.getByRole("heading", { name: "Attendance", exact: true });
  await expect(marks.or(page.getByText("You cannot open this page"))).toBeVisible({
    timeout: 15_000,
  });
  test.skip((await marks.count()) === 0, "the trainer portal flag is off");
  const registrations = await (await page.request.get(store)).json();

  try {
    await page.getByRole("list", { name: "Sessions" }).getByRole("button").first().click();
    const late = page
      .getByRole("group", { name: "TEP Vuthy" })
      .getByRole("button", { name: "Late" });
    await late.click();
    await page.getByRole("button", { name: "Cancel the registration of MAO Sreypov" }).click();
    await page.getByRole("button", { name: "Cancel registration", exact: true }).click();
    await expect(page.getByText("The registration of MAO Sreypov is cancelled.")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("group", { name: "MAO Sreypov" })).toHaveCount(0);
    await expect(late).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Save attendance" }).click();
    await expect(page.getByText("Attendance saved.")).toBeFocused({ timeout: 15_000 });
  } finally {
    await page.request.put(store, { data: registrations });
    await restore();
  }
});
