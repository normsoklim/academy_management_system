import { expect, test } from "@playwright/test";

import { keepMockData, login } from "./helpers";

// Phase 3, on mocks (D58). Skipped unless NEXT_PUBLIC_FEATURE_LMS is on.
test("a student sees their online courses and filters them", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/learn" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await expect(title).toHaveText("Pick up where you left off");
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  const courses = page.getByRole("region", { name: "Your courses" });
  await expect(courses.getByRole("article")).toHaveCount(3);

  await courses.getByRole("button", { name: "Completed" }).press("Enter");
  await expect(courses.getByRole("article")).toHaveCount(1);
  await expect(page).toHaveURL(/\?show=completed$/);
  await page.reload();
  await expect(courses.getByRole("article")).toHaveCount(1);
});

test("a student searches the library and keeps the filters after a reload", async ({ page }) => {
  await login(page, "phan.sreyneang@example.com", { next: "/en/learn/library" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  const cards = page.getByRole("main").getByRole("article");
  await expect(cards).toHaveCount(6);
  await expect(page.getByRole("link", { name: "See the learning pass" })).toBeVisible();
  await page.getByRole("button", { name: "Open to me" }).press("Enter");
  await expect(cards).toHaveCount(1);
  await page.getByRole("button", { name: "All courses" }).click();
  await page.getByRole("searchbox", { name: "Search courses" }).pressSequentially("lim sopheap");
  await expect(cards).toHaveCount(1);
  await expect(page).toHaveURL(/\?q=lim\+sopheap$/);
  await page.reload();
  await expect(cards).toHaveCount(1);
  await page.getByRole("navigation", { name: "Learning" }).getByText("Library").click();
  await expect(cards).toHaveCount(6);
  const box = page.getByRole("searchbox", { name: "Search courses" });
  await expect(box).toHaveValue("");
  await box.pressSequentially("lim sopheap");
  await page.getByRole("button", { name: "TAX" }).click();
  await page.getByRole("button", { name: "Show all courses" }).press("Enter");
  await expect(box).toBeFocused();
  await expect(cards).toHaveCount(6);
  await expect(page).toHaveURL(/\/learn\/library$/);
});

test("a student opens a course from the library and reads what is inside", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/learn/library?category=TAX" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await page.getByRole("link", { name: "View course" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Tax Compliance Fundamentals for SMEs",
  );
  await expect(page.getByRole("link", { name: "Buy this course" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Watch free/ })).toHaveCount(1);
  await page.getByRole("button", { name: /^Records that hold up/ }).press("Enter");
  await expect(page.getByText("Setting up a simple folder system")).toBeVisible();
  await expect(page.getByText("Your monthly filing calendar")).toHaveCount(0);

  await page.goto("/en/learn/courses/NONE");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Course not found");
});

test("a student compares the learning pass, and a pass holder is not asked to buy it", async ({
  page,
}) => {
  await login(page, "phan.sreyneang@example.com", { next: "/en/learn/pass" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await expect(title).toHaveText(/^Four courses open\./);
  const get = page.getByRole("link", { name: "Get the pass" });
  await expect(get).toHaveAttribute("href", "/en/learn/pass/checkout");
  await expect(page.getByText("Practical AI for Everyday Work (yours) and Tax")).toBeVisible();
  // $14.40 while the January early bird runs.
  await expect(page.getByRole("row", { name: /^You pay/ })).toContainText(
    /Once, from \$(14\.40|15)/,
  );

  await page.context().clearCookies();
  await login(page, "gracepass@example.com", { next: "/en/learn" });
  await page.getByRole("link", { name: "See what your pass covers" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Your learning pass" })).toBeVisible();
  await expect(
    page.getByText(/^Payment is due\. Access ends \d{1,2} \w{3,4} \d{4}\.$/),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Renew the pass" })).toBeVisible();
  await expect(page.getByRole("row", { name: /^You pay/ })).toContainText("$12 every month");
  await expect(get).toHaveCount(0);
});

test("a student resumes a lesson, watches some of it and finds the place again", async ({
  page,
}) => {
  const restore = keepMockData(page);
  // No other test writes the progress of this student.
  await login(page, "phan.sreyneang@example.com", { next: "/en/learn" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  try {
    await page.getByRole("link", { name: "Resume lesson" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Building the slides");
    const position = page.getByRole("slider", { name: "Position in the lesson" });
    await expect(position).toHaveAttribute("aria-valuetext", "6:48 of 15:20");

    const video = page.getByRole("region", { name: "Video" });
    await video.getByRole("button", { name: "Play" }).first().press("Enter");
    // The big button is gone, and the focus stays in the player.
    await expect(video.getByRole("button", { name: "Pause" })).toBeFocused();
    await expect(position).toHaveAttribute("aria-valuetext", /^6:5\d of/);
    const saved = page.waitForResponse((r) => r.url().endsWith("/progress") && r.ok());
    await video.getByRole("button", { name: "Pause" }).press("Enter");
    await saved;
    await position.press("ArrowRight");
    // The list closes and comes back, with the focus on its button.
    await page.getByRole("button", { name: "Hide lessons" }).press("Enter");
    await expect(page.getByRole("button", { name: "Show lessons" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("link", { name: "Go to next item" })).toBeVisible();
    const stopped = await position.getAttribute("aria-valuetext");

    await page.getByRole("button", { name: "Files (3)" }).press("Enter");
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: /^Lesson transcript/ }).press("Enter");
    expect((await download).suggestedFilename()).toBe("transcript.pdf");

    // Leaving saves the move that was made after the pause.
    const left = page.waitForResponse((r) => r.url().endsWith("/progress") && r.ok());
    const lessons = page.getByRole("navigation", { name: "Course lessons" });
    await lessons.getByRole("link", { name: /^Reviewing before you send/ }).press("Enter");
    await left;
    const title = page.getByRole("heading", { level: 1, name: "Reviewing before you send" });
    await expect(title).toBeFocused();
    await expect(page).toHaveTitle(/^Reviewing before you send/);
    await page.goto("/en/learn/courses/AI2601-201/lessons/building-the-slides");
    await expect(position).toHaveAttribute("aria-valuetext", stopped!);
  } finally {
    await restore();
  }
});

test("a student skips 10 seconds and opens the lesson in full screen", async ({ page }) => {
  const restore = keepMockData(page);
  const path = "/en/learn/courses/AI2601-201/lessons/building-the-slides";
  await login(page, "phan.sreyneang@example.com", { next: path });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");
  const video = page.getByRole("region", { name: "Video" });
  const position = page.getByRole("slider", { name: "Position in the lesson" });
  const start = Number(await position.inputValue());
  await video.getByRole("button", { name: "Forward 10 seconds" }).click();
  await expect(position).toHaveValue(String(start + 10));
  await video.getByRole("button", { name: "Back 10 seconds" }).press("Enter");
  await expect(position).toHaveValue(String(start));
  await video.getByRole("button", { name: "Full screen", exact: true }).click();
  const exit = video.getByRole("button", { name: "Exit full screen" });
  await expect(exit).toBeInViewport();

  // The settings menu also shows in full screen, and works with the keyboard.
  const settings = video.getByRole("button", { name: "Settings" });
  await settings.click();
  await page.getByRole("menuitem", { name: /^Speed/ }).click();
  await expect(page.getByRole("menuitemradio", { name: "Normal" })).toBeFocused();
  await page.getByRole("menuitemradio", { name: "1.25×" }).click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await exit.click();
  await expect(video.getByRole("button", { name: "Full screen", exact: true })).toBeVisible();
  await settings.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Speed 1.25×" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitemradio", { name: "1.25×" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("menuitem", { name: "Speed 1.25×" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(settings).toBeFocused();
  await restore();
});

test("a lesson and the page after it have side margins", async ({ page }) => {
  await login(page, "student@example.com", { next: "/en/learn/courses/LAW2601-201" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await page.getByRole("link", { name: "Start", exact: true }).click();
  await expect(title).toHaveText("What makes a contract");
  const lessons = page.getByRole("navigation", { name: "Course lessons" });
  expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(20);
  const right = await lessons.evaluate((el) => innerWidth - el.getBoundingClientRect().right);
  expect(right).toBeGreaterThanOrEqual(20);
  // Next.js keeps the lesson hidden in the page.
  await page.goBack();
  await expect(title).toHaveText("Contract Basics for SMEs");
  expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(20);
  await page.getByRole("link", { name: "All video courses" }).click();
  await expect(title).toHaveText("Video courses");
  expect((await title.boundingBox())!.x).toBeGreaterThanOrEqual(20);
});

test("a lesson stays closed without access, except the free one", async ({ page }) => {
  await login(page, "empty@example.com", { next: "/en/learn" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await page.goto("/en/learn/courses/AI2601-201/lessons/building-the-slides");
  await expect(title).toHaveText("This lesson is locked");
  await expect(page.getByRole("link", { name: "Buy this course" })).toBeVisible();
  await page.goto("/en/learn/courses/AI2601-201");
  await page.getByRole("link", { name: /^Watch free/ }).press("Enter");
  await expect(title).toHaveText("What AI can and can't do");
  await expect(page.getByText("Your progress is not saved.")).toBeVisible();
});

test("the public catalog mixes in the video courses", async ({ page }) => {
  await page.goto("/en/courses");
  const video = page.getByRole("radio", { name: "Video course" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Live webinar" })).toBeVisible();
  test.skip((await video.count()) === 0, "LMS is off");

  await video.check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/[?&]format=online_video/);
  await expect(page.getByRole("main").getByRole("article")).toHaveCount(6);
  await page.getByRole("link", { name: /^View course.*TAX2601-101$/ }).click();
  // A visitor signs in first, then lands on the course.
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Flearn%2Fcourses%2FTAX2601-101$/);
});

test("My learning is in the main navigation on desktop and mobile", async ({ page }) => {
  await page.goto("/en/about");
  const desktop = page.getByRole("navigation", { name: "Main navigation" });
  const link = desktop.getByRole("link", { name: "My learning" });
  test.skip((await link.count()) === 0, "LMS is off");
  await expect(link).toHaveAttribute("href", "/en/learn");

  await page.setViewportSize({ width: 1024, height: 800 });
  await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByRole("button", { name: "Open menu" }).press("Enter");
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "My learning" }),
  ).toHaveAttribute("href", "/en/learn");
});

test("the learning pages ask for a login first", async ({ page }) => {
  await page.goto("/en/learn");
  await expect(page).toHaveURL(/\/en\/login\?next=%2Fen%2Flearn$/);
});

test("a student takes a module quiz, fails it, tries again and passes", async ({ page }) => {
  const restore = keepMockData(page);
  // No other test takes the quizzes of this student.
  await login(page, "nhem.dalin@example.com", {
    next: "/en/learn/courses/AI2601-201/quizzes/quiz-decks",
  });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  const RIGHT = [
    "One idea",
    "Say which slide matters most and set the limit again",
    "Sales grew because repeat customers came back",
    "Check it against the source document",
    "Before asking for any slides",
  ];
  const take = async (from: number, wrong?: string) => {
    for (let n = from; n < RIGHT.length; n++) {
      await expect(page.getByText(`Question ${n + 1} of 5.`)).toBeVisible();
      const answer = n < 2 && wrong ? page.getByRole("radio").nth(1 - n) : null;
      await (answer ?? page.getByRole("radio", { name: RIGHT[n] })).press("Space");
      if (n < RIGHT.length - 1)
        await page.getByRole("button", { name: "Next", exact: true }).press("Enter");
    }
    await page.getByRole("button", { name: "Finish quiz" }).press("Enter");
    await page.getByRole("dialog").getByRole("button", { name: "Hand in" }).press("Enter");
  };

  try {
    // A timed quiz never starts by itself.
    await expect(title).toHaveText("This quiz has a time limit");
    await page.getByRole("button", { name: "Start the quiz" }).press("Enter");
    await expect(title).toHaveText("What should each slide carry?");
    await expect(page.getByText(/^Time left: (20:00|19:\d\d)$/)).toBeVisible();
    await expect(page.getByText("Try 1 of 3")).toBeVisible();
    // Any question can be opened at once, but all need an answer before handing in.
    await page.getByRole("button", { name: /^Question 5, not answered/ }).press("Enter");
    await expect(page.getByText("Question 5 of 5.")).toBeVisible();
    await expect(title).toBeFocused();
    await expect(page.getByRole("button", { name: "Finish quiz" })).toBeDisabled();
    await page.getByRole("button", { name: /^Question 1, not answered/ }).press("Enter");
    const saved = page.waitForResponse((r) => r.request().method() === "PUT" && r.ok());
    await page.getByRole("radio", { name: "Three bullet points" }).press("Space");
    await saved;
    await page.getByRole("button", { name: "Next", exact: true }).press("Enter");
    await expect(title).toBeFocused();
    // A reload opens the first question without an answer.
    await page.reload();
    await expect(title).toHaveText(/^You ask AI for a five-slide deck/);
    await page.getByRole("button", { name: "Previous" }).press("Enter");
    await expect(page.getByRole("radio", { name: "Three bullet points" })).toBeChecked();
    await page.getByRole("button", { name: "Next", exact: true }).press("Enter");
    await take(1, "wrong");

    await expect(title).toHaveText("3 of 5 right");
    await expect(title).toBeFocused();
    await expect(page.getByText("You need 4 to pass. You have 2 tries left today.")).toBeVisible();
    await expect(page.getByText(/^Look again at: One idea per slide/)).toBeVisible();
    await expect(page.getByText("One idea", { exact: true })).toHaveCount(0);

    await page.getByRole("button", { name: "Try again" }).press("Enter");
    await expect(page.getByText("Try 2 of 3")).toBeVisible();
    // The answer of the API when a new step was added since: the try is kept for later.
    // The mock service worker answers before page.route would, so the answer is made in the page.
    await page.evaluate(() => {
      const real = window.fetch;
      window.fetch = (input, init) =>
        String(input instanceof Request ? input.url : input).includes("/attempts/")
          ? Promise.resolve(Response.json({ code: "quiz_locked" }, { status: 403 }))
          : real(input, init);
    });
    await page.getByRole("radio", { name: RIGHT[0] }).press("Space");
    await expect(title).toHaveText("The final quiz is still locked");
    await expect(title).toBeFocused();
    await page.reload();
    await expect(page.getByText("Try 2 of 3")).toBeVisible();
    await take(0);
    await expect(title).toHaveText("5 of 5 right");
    await page.getByRole("link", { name: "Back to the lessons" }).press("Enter");
    await expect(title).toHaveText("Practical AI for Everyday Work");
  } finally {
    await restore();
  }
});

test("the final quiz stays locked until the rest is done", async ({ page }) => {
  await login(page, "student@example.com", {
    next: "/en/learn/courses/AI2601-201/quizzes/final-quiz",
  });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");
  await expect(title).toHaveText("The final quiz is still locked");
  await page.goto("/en/learn/courses/AI2601-201/quizzes/none");
  await expect(title).toHaveText("Quiz not found");
});

test("a student downloads, copies and checks their online certificate", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await login(page, "student@example.com", { next: "/en/learn/certificates" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  await expect(title).toHaveText("Certificates");
  await expect(page.getByRole("img", { name: "QR code to check this certificate" })).toBeVisible();
  await expect(
    page.getByText("Certificate CERT-2026-00012 for Cybersecurity Basics for Every Employee"),
  ).toBeAttached();
  await expect(
    page.getByRole("heading", { level: 2, name: "Cybersecurity Basics for Every Employee" }),
  ).toBeVisible();
  await expect(page.getByText("Valid", { exact: true })).toBeVisible();
  await expect(page.getByText("2 Dec 2026", { exact: true })).toBeVisible();
  await expect(page.getByText("CERT-2026-00012", { exact: true }).last()).toBeVisible();

  const template = page.getByRole("figure");
  await expect(template).toContainText("Certificate of completion, online course");
  await expect(template).toContainText("(IT2601-201), taught by Mr. SOK Vannak.");
  await expect(template).toContainText("Finished 2 December 2026");

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Download PDF/ }).press("Enter");
  expect((await download).suggestedFilename()).toBe("CERT-2026-00012.pdf");

  await page.getByRole("button", { name: /^Copy the check link/ }).press("Enter");
  await expect(page.getByRole("button", { name: /^Link copied/ })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/verify\/demo-CERT-2026-00012$/,
  );

  const next = page.getByRole("region", { name: "Next: Practical AI for Everyday Work" });
  await expect(next).toBeVisible();
  await expect(
    next.getByText(
      "Finish your lessons and quizzes. The Academic Team then approves your certificate, usually within two working days.",
    ),
  ).toBeVisible();
  const row = (name: string) => next.getByRole("listitem").filter({ hasText: name });
  await expect(row("Watch the lessons")).toContainText("7 of 12");
  await expect(row("Pass the module quizzes")).toContainText("2 of 3");
  await expect(row("Pass the final quiz")).toContainText("0 of 1");
  await expect(row("Academic Team approval")).toContainText("0 of 1");
  await expect(next.getByRole("link", { name: "Resume the course" })).toHaveAttribute(
    "href",
    "/en/learn/courses/AI2601-201/lessons/building-the-slides",
  );

  await page.goto("/en/verify/demo-CERT-2026-00012");
  await expect(page.getByRole("heading", { name: "Valid", exact: true })).toBeVisible();
  await expect(page.getByText("Cybersecurity Basics for Every Employee")).toBeVisible();
});

test("a course waiting for approval and a student with no certificates", async ({ page }) => {
  await login(page, "waiting@example.com", { next: "/en/learn/certificates" });
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toBeVisible();
  test.skip((await page.getByRole("navigation", { name: "Learning" }).count()) === 0, "LMS is off");

  const next = page.getByRole("region", {
    name: "Next: Cybersecurity Basics for Every Employee",
  });
  await expect(next).toBeVisible();
  await expect(
    next.getByText(
      "Your lessons and quizzes are done. The Academic Team is checking your certificate, usually within two working days.",
    ),
  ).toBeVisible();
  const row = (name: string) => next.getByRole("listitem").filter({ hasText: name });
  await expect(row("Watch the lessons")).toContainText("6 of 6");
  await expect(row("Pass the module quizzes")).toContainText("1 of 1");
  await expect(row("Pass the final quiz")).toContainText("1 of 1");
  await expect(row("Academic Team approval")).toContainText("0 of 1");
  await expect(next.getByRole("link", { name: "Open the course" })).toHaveAttribute(
    "href",
    "/en/learn/courses/IT2601-201",
  );
  await expect(page.getByRole("heading", { name: "No certificates yet" })).toBeVisible();

  await page.context().clearCookies();
  await login(page, "empty@example.com", { next: "/en/learn/certificates" });
  await expect(title).toHaveText("Certificates");
  await expect(page.getByRole("heading", { name: "No certificates yet" })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Next:/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Browse the video courses" })).toHaveAttribute(
    "href",
    "/en/learn/library",
  );
});

// P3.0-07e. The mock Bakong pays 10 seconds after the QR code is made.
test("a student buys a video course by KHQR and starts it", async ({ page }) => {
  const restore = keepMockData(page);
  await login(page, "empty@example.com", { next: "/en/learn/courses/TAX2601-101" });
  try {
    await page.getByRole("link", { name: "Buy this course" }).click();
    await expect(page.getByRole("heading", { name: "Pay for your course" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Your order" })).toContainText("$22");
    await page.getByRole("button", { name: "Show QR code" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Scan with your banking app" })).toBeFocused();
    await expect(page.getByRole("heading", { name: "The course is yours" })).toBeFocused({
      timeout: 25_000,
    });
    await expect(page.getByText(/You can watch it until/)).toBeVisible();
    // Coming back does not open a second order.
    await page.reload();
    await expect(page.getByRole("heading", { name: "The course is yours" })).toBeVisible();
    await page.getByRole("link", { name: "Start learning" }).click();
    await expect(page).toHaveURL(/\/learn\/courses\/TAX2601-101\/lessons\//);
  } finally {
    await restore();
  }
});

test("a student sends a bank transfer for the learning pass and waits", async ({ page }) => {
  const restore = keepMockData(page);
  await login(page, "empty@example.com", { next: "/en/learn/pass" });
  try {
    await page.getByRole("link", { name: "Get the pass" }).click();
    await expect(page.getByRole("heading", { name: "Pay for your learning pass" })).toBeVisible();
    await page.getByRole("button", { name: /^Bank transfer/ }).press("Enter");
    await page.getByRole("button", { name: "Show bank details" }).click();
    await page.locator("#transfer-reference").fill("TRF-E2E-PASS");
    // Pressing KHQR while the transfer is sent must do nothing, or the student could pay twice.
    const khqr = page.locator("[aria-pressed]").filter({ hasText: "KHQR" });
    const pressed = khqr.evaluate(
      (tile: HTMLElement) =>
        new Promise<string | null>((resolve) =>
          new MutationObserver(() => {
            tile.click();
            resolve(tile.getAttribute("aria-disabled"));
          }).observe(tile, { attributeFilter: ["aria-disabled"] }),
        ),
    );
    await page.getByRole("button", { name: "Send for checking" }).click();
    expect(await pressed).toBe("true");
    const checking = page.getByRole("heading", { name: "We are checking your transfer" });
    await expect(checking).toBeFocused({ timeout: 15_000 });
    await page.reload();
    await expect(checking).toBeVisible();
    await page.goto("/en/learn/pass");
    await expect(page.getByRole("link", { name: "Get the pass" })).toBeVisible();
  } finally {
    await restore();
  }
});

test("a course that is already open, or was taken away, is not sold", async ({ page }) => {
  await login(page, "revoked@example.com", { next: "/en/learn/courses/AI2601-201/checkout" });
  await expect(page.getByRole("heading", { name: "You cannot buy this course" })).toBeVisible();
});
