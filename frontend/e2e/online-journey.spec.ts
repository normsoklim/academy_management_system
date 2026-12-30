import { expect, test, type Page } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// P3.5-07. The online course journey, on mocks (D58). Skipped unless NEXT_PUBLIC_FEATURE_LMS is on.
let restore: () => Promise<void>;
test.beforeEach(({ page }) => {
  restore = keepMockData(page);
});
test.afterEach(() => restore());

async function open(page: Page, email: string) {
  await login(page, email, { next: "/en/learn" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");
}

/** A request from inside the page, so the mock service worker answers it. */
const api = (page: Page, path: string, method = "GET", body?: unknown) =>
  page.evaluate(
    async ([path, method, body]) => {
      const response = await fetch(`/api/v1${path}`, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body,
      });
      const json = response.headers.get("content-type")?.includes("json");
      return { status: response.status, body: json ? await response.json() : null };
    },
    [path, method, body === undefined ? undefined : JSON.stringify(body)] as const,
  );

/** Neither the player, the lesson list nor the lesson's own title is on the page. */
async function expectLocked(page: Page, path: string, lessonTitle: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This lesson is locked");
  await expect(page.getByRole("region", { name: "Video" })).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Course lessons" })).toHaveCount(0);
  await expect(page.getByRole("main").getByText(lessonTitle)).toHaveCount(0);
}

async function expectRefused(page: Page, path: string, method = "GET", body?: unknown) {
  const answer = await api(page, path, method, body);
  // Only the error code: nothing of the lesson, quiz or file comes with it.
  expect(answer, path).toEqual({ status: 403, body: { code: "no_access" } });
}

test("a student buys a course, finishes it and gets a certificate that checks as valid", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "empty@example.com");

  await page.goto("/en/learn/courses/IT2601-201");
  await page.getByRole("link", { name: "Buy this course" }).click();
  await page.getByRole("button", { name: "Show QR code" }).click();
  // The mock Bakong pays 10 seconds after the QR code is made.
  await expect(page.getByRole("heading", { name: "The course is yours" })).toBeVisible({
    timeout: 25_000,
  });
  // With the date the page has read the new access, so the link goes to the first lesson.
  await expect(page.getByText(/You can watch it until/)).toBeVisible();
  await page.getByRole("link", { name: "Start learning" }).click();
  await expect(page.getByRole("region", { name: "Video" })).toBeVisible();

  // Watching every lesson would take over an hour, so progress goes through the page's own API.
  // The mock credits no more than the time that passed, so Date.now jumps ahead for each save.
  const course = "/me/online-courses/IT2601-201";
  const steps: { id: string; kind: string; durationSeconds: number }[] = (
    await api(page, course)
  ).body.syllabus.flatMap((m: { steps: unknown[] }) => m.steps);
  const lessons = steps.filter((s) => s.kind === "lesson");
  for (const [i, lesson] of lessons.entries()) {
    const path = `${course}/lessons/${lesson.id}`;
    expect((await api(page, path)).status).toBe(200);
    const saved = await page.evaluate(
      async ([url, seconds, hours]) => {
        const real = Date.now;
        Date.now = () => real() + hours * 3_600_000;
        try {
          const response = await fetch(url, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ positionSeconds: seconds, played: [[0, seconds]] }),
          });
          return await response.json();
        } finally {
          Date.now = real;
        }
      },
      [`/api/v1${path}/progress`, lesson.durationSeconds, i + 1] as const,
    );
    expect(saved.done, lesson.id).toBe(true);
  }

  // The module quiz through the API; the right options of the sample questions say "right".
  const quiz = `${course}/quizzes/quiz-phishing`;
  const { attempt } = (await api(page, `${quiz}/attempts`, "POST")).body;
  const answers = Object.fromEntries(
    attempt.questions.map((q: { id: string; options: { id: string; text: string }[] }) => [
      q.id,
      q.options.filter((o) => /right/.test(o.text)).map((o) => o.id),
    ]),
  );
  const graded = await api(page, `${quiz}/attempts/${attempt.id}/submit`, "POST", { answers });
  expect(graded.body.result.passed).toBe(true);

  // The final quiz through the page.
  await page.goto("/en/learn/courses/IT2601-201/quizzes/final-quiz");
  for (let n = 1; n <= 10; n++) {
    await expect(page.getByText(`Question ${n} of 10.`)).toBeVisible();
    const right = page.getByRole("radio", { name: /^(The right answer|True \(right\))$/ });
    const many = page.getByRole("checkbox", { name: /right answer/ });
    await expect(right.or(many).first()).toBeVisible();
    if (await right.count()) await right.press("Space");
    else for (const box of await many.all()) await box.press("Space");
    if (n < 10) await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await page.getByRole("button", { name: "Finish quiz" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hand in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("10 of 10 right");

  await page.context().clearCookies();
  await login(page, "admin@example.com", { next: "/admin/certificates" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip(
    (await page.getByRole("button", { name: "Online learning" }).count()) === 0,
    "the certificates flag is off",
  );
  // The other one waiting for this course is the seeded one of waiting@example.com.
  await page
    .getByRole("listitem")
    .filter({ hasText: "Online course IT2601-201, finished", hasNotText: "24 Dec 2026" })
    .getByRole("button", { name: /^Issue certificate to/ })
    .click();
  await page.getByRole("dialog").getByRole("button", { name: "Issue certificate" }).click();
  const issued = page.getByRole("status").filter({ hasText: "Issued certificate CERT-" });
  await expect(issued).toBeVisible({ timeout: 15_000 });
  const number = (await issued.innerText()).match(/CERT-\d{4}-\d{5}/)![0];

  await page.context().clearCookies();
  await login(page, "empty@example.com", { next: "/en/learn/certificates" });
  await expect(page.getByText(number, { exact: true }).last()).toBeVisible();
  await page.getByRole("button", { name: /^Copy the check link/ }).click();
  await expect(page.getByRole("button", { name: /^Link copied/ })).toBeVisible();
  await page.goto(await page.evaluate(() => navigator.clipboard.readText()));
  await expect(page.getByRole("heading", { name: "Valid", exact: true })).toBeVisible();
  await expect(page.getByText("Cybersecurity Basics for Every Employee")).toBeVisible();
});

test("a student pays for a course with a discount code", async ({ page }) => {
  await login(page, "admin@example.com", { next: "/admin" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Its own code: the seeded ones have end dates.
  await api(page, "/promo-codes", "POST", {
    code: "E2EHALF",
    percentOff: 50,
    amountOffCents: null,
    scope: "all",
    startsOn: "2026-01-01",
    endsOn: "2099-01-01",
    maxUses: null,
  });
  await api(page, "/promo-codes/E2EHALF/schedule", "POST");
  await page.context().clearCookies();

  await open(page, "empty@example.com");
  await page.goto("/en/learn/courses/IT2601-201");
  await page.getByRole("link", { name: "Buy this course" }).click();
  await expect(page.getByRole("button", { name: "Show QR code" })).toBeVisible();
  const field = page.getByLabel("Discount code");
  test.skip((await field.count()) === 0, "the promotions flag is off");
  await field.fill("nope");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(field).toHaveAccessibleDescription("This code cannot be used.");
  await field.fill("e2ehalf");
  await field.press("Enter");
  const remove = page.getByRole("button", { name: "Remove code E2EHALF" });
  await expect(remove).toBeFocused();
  await expect(
    page.getByRole("complementary").getByText("Code E2EHALF", { exact: true }),
  ).toBeVisible();
  await remove.press("Enter");
  await expect(field).toBeFocused();
});

test("a pass holder opens a pass course, but not a course outside the pass", async ({ page }) => {
  await open(page, "newpass@example.com");

  await page.goto("/en/learn/courses/BUS2601-201/lessons/choosing-what-to-do-first");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choosing what to do first");
  await expect(page.getByRole("region", { name: "Video" })).toBeVisible();

  await expectLocked(
    page,
    "/en/learn/courses/TAX2601-101/lessons/your-monthly-filing-calendar",
    "Your monthly filing calendar",
  );
  await expect(page.getByRole("link", { name: "Buy this course" })).toBeVisible();
  await expectRefused(page, "/me/online-courses/TAX2601-101/lessons/your-monthly-filing-calendar");
});

test("after access has ended or was removed, the lesson stays closed", async ({ page }) => {
  // The pass of this student is over; revoked@ had a bought course taken away.
  await open(page, "passended@example.com");
  await expectLocked(
    page,
    "/en/learn/courses/HR2601-201/lessons/setting-a-fair-salary",
    "Setting a fair salary",
  );
  await expectRefused(page, "/me/online-courses/HR2601-201/lessons/setting-a-fair-salary");

  await page.context().clearCookies();
  await open(page, "revoked@example.com");
  await expectLocked(
    page,
    "/en/learn/courses/AI2601-201/lessons/building-the-slides",
    "Building the slides",
  );
  const lesson = "/me/online-courses/AI2601-201/lessons/building-the-slides";
  await expectRefused(page, lesson);
  await expectRefused(page, `${lesson}/files/transcript`);
});

test("guessed addresses of a lesson, quiz and certificate are refused", async ({ page }) => {
  await open(page, "empty@example.com");
  const course = "/me/online-courses/AI2601-201";

  await expectLocked(
    page,
    "/en/learn/courses/AI2601-201/lessons/building-the-slides",
    "Building the slides",
  );
  await expectLocked(
    page,
    "/en/learn/courses/AI2601-201/quizzes/quiz-decks",
    "What should each slide carry?",
  );
  await expect(page.getByRole("radio")).toHaveCount(0);

  await expectRefused(page, `${course}/lessons/building-the-slides`);
  await expectRefused(page, `${course}/lessons/building-the-slides/progress`, "PUT", {
    positionSeconds: 10,
    played: [[0, 10]],
  });
  await expectRefused(page, `${course}/lessons/building-the-slides/files/transcript`);
  await expectRefused(page, `${course}/quizzes/quiz-decks`);
  await expectRefused(page, `${course}/quizzes/quiz-decks/attempts`, "POST");
  await expectRefused(page, `${course}/quizzes/final-quiz`);

  // The certificate of the design belongs to another student's list: not found, and no file.
  expect(await api(page, "/certificates/CERT-2026-00012/pdf")).toEqual({
    status: 404,
    body: { code: "certificate_not_found" },
  });
});

test("an order made before a course was unpublished can still be paid", async ({ page }) => {
  await open(page, "empty@example.com");
  await page.goto("/en/learn/courses/IT2601-201/checkout");
  const start = page.getByRole("button", { name: "Show QR code" });
  test.skip(
    !(await start.waitFor().then(
      () => true,
      () => false,
    )),
    "the payments flag is off",
  );
  await page.context().clearCookies();
  await login(page, "admin@example.com", { next: "/admin" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const off = await api(page, "/online-courses/IT2601-201/unpublish", "POST", { reason: "Old" });
  expect(off.status).toBe(200);
  await page.context().clearCookies();

  await login(page, "empty@example.com", { next: "/en/learn/courses/IT2601-201/checkout" });
  await expect(page).toHaveURL(/\/checkout\/[^/]+$/);
  await expect(page.getByText("Cybersecurity Basics for Every Employee").first()).toBeVisible();
  // Without an order there is nothing to find.
  await page.context().clearCookies();
  await login(page, "nopasssale@example.com", { next: "/en/learn/courses/IT2601-201/checkout" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page).toHaveURL(/learn\/courses\/IT2601-201\/checkout$/);
  await expect(page.getByRole("button", { name: "Show QR code" })).toHaveCount(0);
});
