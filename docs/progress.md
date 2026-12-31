# Progress log

Newest entry first. Use the handoff template in `AGENT.md`.

## 2026-12-31 | Profile picture of a student | done on mocks

- Branch: main.
- Done, asked for by the user: a student uploads, changes and removes a picture on `/account`. It is saved at once, apart from the form, and shows on the page and in the site header. The rules are those of the trainer photo: JPEG, PNG or WebP, up to 2 MB. Without a picture, or when it cannot load, the initials show. The "Enrolled as a guest before?" card is gone from the profile page (user): the tab "Link past enrollments" leads to the same page.
- Not done: no cropping; the middle of the picture is shown. Staff do not see it, and staff accounts have no picture.
- Next step: as in the entry below (compare the backend code with the contract).
- Files touched: frontend/src/features/account/components/{ProfilePhoto,ProfileForm}.tsx, components/site/{AvatarPhoto,AccountMenu}.tsx, lib/{api/client.ts,auth/session.tsx}, mocks/handlers.ts, messages, tests, docs/{api-contract,sitemap}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (947), all 123 browser tests ✓ (the new one was corrected and then run three times on its own), builds with every flag on and off ✓, the page looked at in 375 and 1280 px (no sideways scroll at 768). Advisor review: nothing blocking, its findings are fixed.
- Blockers / questions: the new Khmer texts need a native check.
- Requests for backend: `POST /uploads/profile-photo`, `PUT /me/photo`, and `photoUrl` in `GET /auth/me`. Read the notes in the contract about location data in photos and deleting old files.

## 2026-12-31 | P4.1 KPI dashboard (D63) | done on mocks

- Branch: main.
- Done, asked for by the user: `/admin/kpis`, read-only and for the Administrator only, behind `NEXT_PUBLIC_FEATURE_KPI` (off). It shows the nine KPIs of the project plan for the chosen dates, compared with the same number of days before, with a CSV export and a link to the report behind each number, except completion. It reads the existing reports, so there is no new endpoint.
- Not done: no churn percent, because the memberships report knows only the current state. No category filter and no charts. The rest of Phase 4 stays closed.
- Next step: compare the backend code (`normsoklim/academy_management_api`) with `docs/api-contract.md` and update `docs/backend-alignment.md`, then connect login first (T2.10).
- Files touched: frontend/src/features/admin/{kpis,nav.ts,certificates/api.ts}, app/admin/kpis, lib/{features,auth/permissions}.ts, mocks/phase2/certificates.ts, messages/en.json, e2e/kpis.spec.ts, docs, CLAUDE.md, AGENT.md, .env.example.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (945), all 122 browser tests ✓, builds with every flag on and off ✓, the page looked at in 375 and 1280 px (no sideways scroll at 768). Two advisor reviews: nothing blocking, their findings are fixed.
- Blockers / questions: is revenue after refunds the right headline? Does the business want the read-only Management role of the project plan?
- Requests for backend: `completedBatchEnrollments` and `eligibleEnrollments` in the certificates report, the permission `kpi.view` for the Administrator, and later churn counted from history. Also: the `backend` link in this repository has no `.gitmodules`, so a fresh clone gets an empty folder.

## 2026-12-31 | Staff write the course page text, trainer initials, agreement line (D62) | done on mocks

- Branch: main.
- Done: the staff course form has a "Course page text" section: what people will learn, skills, and modules, or an agenda for a webinar. A preview shows it before saving, and the publish confirmation says which parts are empty. The public course page shows the saved text of a published course. Trainers without a photo show their initials instead of a grey box. The line "you agree to the Terms" is built on register, enroll, group registration, contact and the checkouts, but hidden behind `NEXT_PUBLIC_FEATURE_POLICIES` (off).
- Not done: the texts are still samples. The agreement line stays off until the policy text is approved, D15 and D16 are decided and the API records acceptance. "Continue with Google" and a 100% discount code have no such line.
- Next step: get the real course texts and the approved policy text.
- Good to know: saved text reaches the public page only with `NEXT_PUBLIC_FEATURE_TRAINER_PORTAL` on.
- Files touched: frontend/src/features/{admin/courses,catalog,policies,trainers} and the forms, mocks, messages, e2e/course-text.spec.ts, docs/api-contract.md, docs/decisions.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (928), all 120 browser tests ✓, builds with the LMS flag on and off ✓, main screens looked at in 375 and 1280 px (no sideways scroll at 768). The agreement line was looked at on the register page only, with the flag on in a test copy. Advisor review: nothing blocking.
- Blockers / questions: the new Khmer texts need a native check.
- Requests for backend: `objectives`, `skills`, `outline` and `agenda` in the admin course endpoints and in `GET /courses/:code` for published courses only (limits in `docs/api-contract.md`); `updatedAt` in the update request with `409 course_changed`; old and new text in the audit log; `termsVersion` stored with registration, enrollment, group and checkout requests.

## 2026-12-31 | Slow pages for signed-in members | done

- Branch: main.
- Done: pages were slow for members because of the mocks, not the design. Pricing the course list for a member read the same dev stores about 1,000 times on Home. Callers that ask at the same moment now share one read (`src/mocks/shared-read.ts`). After joining and paying, the slowest request on Home went from 2.3 s to 0.45 s, and on a course page from 1.2 s to 0.45 s.
- Files touched: frontend/src/mocks.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (917), all 118 browser tests ✓, builds with the LMS flag on and off ✓.
- Requests for backend: `GET /courses` should price the whole list in one go for a member, not one query for each course.

## 2026-12-31 | Policy pages with placeholder text | done, text missing

- Branch: main.
- Done, asked for by the user: `/privacy`, `/terms` and `/refunds`, linked in the footer. Each shows a draft notice and what every section must cover. They are `noindex` and not in the sitemap or the site search.
- Not done: the real text. No agreement line on register, enroll, group registration, contact or the checkouts yet. `km.json` holds the English placeholder text; only the footer links are in Khmer and need a native check.
- Next step: get the approved text, then follow the comment in `features/policies/components/PolicyPage.tsx`.
- Files touched: frontend/src/features/policies, the three pages, SiteFooter, messages, e2e/policies.spec.ts, docs/sitemap.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (916), the new browser tests ✓ (375 and 1280 px). The other browser tests were not run.
- Blockers / questions: refund rules (D16) and membership rules (D15) are not decided; the text needs legal review.
- Requests for backend: none yet. Recording which version of the terms a person accepted will need one.

## 2026-12-31 | Smooth glide to the top after a refresh | done

- Branch: main (a first part is in `ebffea9`).
- Done: the refresh glide no longer jerks. It goes on from the new place when content loads above, never leaps ahead after a slow frame, and the page opens at the old position before the first paint (Safari's engine painted the top first). The event and trainer placeholders on Home have the height of the real cards on desktop.
- Files touched: frontend/src/components/site/{ScrollToTop.tsx,refresh-position.ts}, app/[locale]/layout.tsx, features/home, e2e/refresh-glide.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (916), all 116 browser tests ✓ (the two new ones fail on the old code), builds with the LMS flag on and off ✓.
- Requests for backend: none.

## 2026-12-31 | Course pages after the Coursera layout (D61) | done on mocks

- Branch: main.
- Done: classes and live webinars have one new layout: key facts, section links, what you learn, skills, modules or agenda, trainer, and a price card that stays in view. On a phone the register button is always on the screen. Video courses share the key facts, modules, trainer and price card; they have no section links, "what you learn", skills or bottom bar. Every class and webinar has sample text for these sections. A course that is over leads to the contact page and to open courses.
- Not done: no ratings, reviews, student numbers or photos, because there is no real data. Staff cannot edit the outline and skills yet. The trainer page still has the grey photo box.
- Next step: get the real course texts, and the backend's answer on `skills` and `outline`.
- Files touched: frontend/src/features/{catalog,learning,trainers}, messages, e2e/course-page.spec.ts, docs.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (916), all 114 browser tests ✓, builds with the LMS flag on and off ✓, pages looked at in 375, 768, 1280 and 1366 px. Two reviews; their findings are fixed. In the run before the last one, `member-home.spec.ts:14` and `online-journey.spec.ts:48` failed once each; both passed every time after that and the cause is not found. `online-journey` takes up to 50 of its 60 seconds.
- Blockers / questions: the new Khmer texts need a native check (Khmer is switched off for now, so `/km` opens the English page).
- Requests for backend: `skills` and `outline` in `GET /api/courses/:code` (marked D61 in `docs/api-contract.md`).

## 2026-12-31 | Learning pass price, live catalog and free lesson (D60) | done on mocks

- Branch: main.
- Done: (1) The Administrator sets the learning pass price in Settings, Pricing, with the day it starts. (2) The public catalog follows the API: a new course appears after its approval, an unpublished one leaves the count, and the price filter and sort use the saved price. (3) Staff choose the free lesson on the Lessons tab; the choice goes through the review.
- Not done: the text of scheduled courses in the catalog is still static (T3.8). Before the first answer of the API the page shows the built list for a moment.
- Next step: get answers to the rules marked (proposed) in D59 and D60, then settle the permission names with the backend (entry below).
- Files touched: frontend/src/mocks/phase2, frontend/src/features/{catalog,learning,admin/settings,admin/online-courses,admin/audit-log}, frontend/src/lib/api, messages, e2e, docs, CLAUDE.md, AGENT.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (914), all 111 browser tests ✓, builds with the LMS flag on and off ✓, new screens looked at in 375 and 1280 px. An advisor review and a code review; their findings are fixed. The browser tests also found that the catalog was built twice on load, because Node and browsers put different spaces in dates; fixed, with a test in `frontend/e2e/hydration.spec.ts`.
- Blockers / questions: none new.
- Requests for backend: review everything marked D60 in `docs/api-contract.md`. `GET /courses` must send `categoryCounts`, and the full card fields for online courses.

## 2026-12-30 | Finish the online courses: publishing, new courses, student progress, reports, discount codes (D59) | done on mocks

- Branch: main.
- Done: (1) Trainer Management and the Administrator unpublish a course and publish it again, with a reason; nobody loses access. (2) The Administrator makes a new online course; the system gives the code and the course stays hidden until its first approval. (3) Staff see the students of a course and the progress of each one, without contact details, payments or answers. (4) Reports has "Learning activity", and the Finance report compares single courses with the learning pass. (5) A discount code works when paying for a single online course, never for the pass, and never on top of another discount.
- Not done: a new course does not appear in the public catalog, which is still a static list (T3.8), and hiding an unpublished one leaves the result count one too high. The course list shows 0 learners for a course made here. Sample payments have no online sales, so the income part is empty until something is bought. The learning report uses fixed sample activity. The checkout of a seat takes no code yet.
- Next step: get answers to the rules marked (proposed) in D59, then settle the permission names with the backend (entry below).
- Files touched: frontend/src/mocks/phase2 (published, studio, learning, learning-orders, online-prices, promo-codes, new student-progress and learning-reports), frontend/src/features/{admin/online-courses,admin/reports,admin/finance,learning,catalog,checkout}, frontend/src/app/admin/online-courses/[code]/students, messages, e2e, docs, CLAUDE.md, AGENT.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (904), all 105 browser tests ✓, builds with the LMS flag on and off ✓, new staff screens looked at in 375 and 1280 px. Two advisor reviews and two code reviews; their findings are fixed.
- Blockers / questions: the business decides the (proposed) rules in D59, among them whether one student may use a code more than once. The new Khmer texts need a native check.
- Requests for backend: review everything marked D59 in `docs/api-contract.md`. Codes of scheduled and online courses need one list with a unique constraint. The use limit of a code must be checked and stored in one atomic step.

## 2026-12-30 | Email verification: say when the check itself failed | done on mocks

- Branch: main.
- Done: when the connection drops or the server fails, `/verify-email` says "We could not check your link" with a "Try again" button for the same link. An expired or used link still gets the old message and the form for a new one.
- Not done: "Keep me logged in" on the login page still does nothing. Left as it is for now (user).
- Next step: settle the permission names with the backend (entry below).
- Files touched: frontend/src/features/auth/components/AuthForms.tsx, frontend/src/messages, frontend/e2e/student-flow.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (870), all 101 browser tests ✓, builds with the LMS flag on and off ✓, looked at in 375 and 1280 px.
- Blockers / questions: the new Khmer text needs a native check.
- Requests for backend: accept `remember` in `POST /auth/login`. It is refused today, so the site does not send it, and every session lasts 7 days. When it is false, `aa_refresh` should end with the browser, also after a refresh.

## 2026-12-30 | Never send a payment twice after a lost connection | done on mocks

- Branch: main.
- Done: `apiFetch` repeats a request after a network failure only when it reads data. Payments, registrations and every other change are sent once and the page shows the error. The price quote is the one exception: it saves nothing, so it asks again once by itself. `CLAUDE.md` and `AGENT.md` no longer point to the deleted Phase 2 to 4 plan.
- Not done: nothing.
- Next step: settle the permission names with the backend (entry below).
- Files touched: frontend/src/lib/api/{client,phase2,client.test}.ts, CLAUDE.md, AGENT.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (870), all 100 browser tests ✓, builds with the LMS flag on and off ✓. In a browser, a dropped payment request was sent once. Advisor: no other way to send a payment twice by itself.
- Blockers / questions: none.
- Requests for backend: a person can still press "pay" again after a lost answer. `POST /payments` must then return the payment that is already open, and refunds must respect the `Idempotency-Key`.

## 2026-12-30 | Merge the online LMS into `main` of academy_management_system | done on mocks

- Branch: main.
- Done: the online LMS and the move to the real API are together in `main`. Broken imports fixed (admin parts live in `features/admin/`). The sample API follows the new addresses: `/api/v1`, no `/admin/`, profile on `/auth/me`, registrations on `/enrollments`. A staff list and a public or student list that share an address are told apart by role and page. Trainers have a first and last name everywhere, and the new trainer fields may stay empty. Revoking a certificate works again. Deleted `frontend/{frontend,docs,.claude,.github}` and the second PLAN, CLAUDE, AGENT, LICENSE and docker-compose files in `frontend/`, copies of an older project that came in by accident; the root ones stay.
- Not done: `docs/api-contract.md` still shows the old addresses.
- Next step: settle the permission names below, then try the site with the real API.
- Files touched: frontend/src/mocks, frontend/src/features/{admin,home,auth,membership}, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, frontend/e2e.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (865), all 100 browser tests ✓ (7 after a fix or a rerun on clean data), builds with the LMS flag on and off ✓. Advisor: four faults in the move to the new addresses, fixed. Not tried with the real API.
- Blockers / questions: none.
- Requests for backend: (1) the permission codes in the API (such as `courses.read`) are not the names the site checks (such as `academy.manage`), so once the roles are loaded every staff member except the Super Admin loses their menus. Please agree one list. (2) Say how the API tells a staff list from a public one at the same address (`/courses`, `/events`, `/trainers`, `/memberships`, `/payments`, `/subscription-plans`). (3) Confirm which answers are wrapped in `{ success, data }`; most site calls expect the plain object.

## 2026-12-30 | Missing parts of the online LMS and a new lesson page (P3.2-06, P3.2-08, P3.3-01, P3.4-04, P3.4-09, P3.5-02, P3.5-03) | done on mocks

- Branch: main.
- Done: "Expires in N days" on My learning for the last 7 days. Quiz time limit per course, with the time left on screen and a button for each question. Average score, tries, completion rate and average time to finish for staff. Early bird and 50% off promotions lower online course prices. The lesson page has a new layout: lesson list on the left (can be closed), video with "Go to next item", files on the right; phones keep the tabs. The line about how much video counts as done is gone, as the user asked.
- Not done: discount codes for online courses at checkout. The new layout has no transcript, notes or AI help: they are not in the contract.
- Next step: agree the shared API rules with the backend (docs/backend-alignment.md), then T2.10.
- Files touched: frontend/src/features/learning, frontend/src/features/admin/{online-courses,promotions}, frontend/src/mocks/phase2, frontend/src/messages, frontend/e2e/learning.spec.ts, docs/api-contract.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (864), all 100 browser tests ✓, builds with the LMS flag on and off ✓. Looked at in 375 and 1280 px, the lesson page also in 768, 1024 and 1440 px.
- Blockers / questions: when the time runs out, the saved answers are handed in and the try counts. Is that right? The January early bird for AI and LAW now also lowers their online courses.
- Requests for backend: review in the contract: quiz `minutes`, `secondsLeft` and `timedOut`; `promotion` on a library course; `averageQuizPercent`, `attempts`, `averagePercent`, `averageDaysToFinish`; and when an unpaid order takes today's price. Please also return the name of the promotion that set the price: the page now guesses it from the price, which can be wrong when two promotions give the same price.

## 2026-12-30 | Lesson player: skip icons and full screen (part of P3.3-01) | done on mocks

- Branch: main.
- Done: a settings button opens a menu with speed, quality and captions, each with its choices, as on YouTube; captions also have an on and off button. Back 10 seconds is an icon too, with a new forward 10 seconds and a full screen button, also in "Preview as student". Skipped time does not count as watched.
- Not done: full screen on an iPhone. Its browser allows it only for a real video, so the button is hidden there until the video host is chosen (D33).
- Next step: agree the shared API rules with the backend (docs/backend-alignment.md), then T2.10.
- Files touched: frontend/src/features/learning/components/{LessonPlayer,PlayerSettings}.tsx, frontend/src/components/ui/dropdown-menu.tsx, frontend/src/messages, frontend/e2e/learning.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓, lesson browser tests ✓, looked at in 375 and 1280 px and in full screen.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-30 | Set the price and access of an online course (part of P3.1-01, P3.2-06) | done on mocks

- Branch: main.
- Done: on "Price and access" the Administrator can set the price, the access period and whether the learning pass includes the course. It counts at once, without a review, and goes to the audit log. Library, course page, checkout and the price in the public catalog follow it. Each order now keeps the period it was sold with, so buyers keep what they paid for. A started course that leaves the pass says so, instead of "your pass has ended".
- Not done: the pass price, the free preview lesson, creating a course. The price filter and sort of the public catalog still use the sample price.
- Next step: agree the shared API rules with the backend (docs/backend-alignment.md), then T2.10.
- Files touched: frontend/src/features/admin/online-courses, frontend/src/features/{learning,checkout}/api.ts, frontend/src/features/learning/components/PayPages.tsx, frontend/src/lib/auth/permissions.ts, frontend/src/mocks/phase2, frontend/src/messages, frontend/e2e/online-staff.spec.ts, docs.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (822), learning, staff, journey and checkout browser tests ✓, builds with the LMS flag on and off ✓, the tab looked at in 375, 768 and 1280 px. Advisor: found one fault in the finished change (a student with an ended pass was told to renew for a course that left the pass), fixed with a test.
- Blockers / questions: is it right that a course taken out of the pass closes at once for people who only have the pass, also in the middle of a paid month?
- Requests for backend: review `PUT /api/admin/online-courses/:code/sale`, `accessPeriod` stored in the order and in `CheckoutOrder`, and `locked: "not_in_pass"`. The limits (10,000 dollars, 36 months) are proposed.

## 2026-12-28 | Lesson files and "Preview as student" in the course editor (rest of P3.1-07, screens for P3.1-05) | done on mocks

- Branch: main.
- Done: a paperclip on each lesson opens its files: add, download, remove (PDF, Word, PowerPoint, Excel, at most 50 MB and 10 a lesson, no macro files). Files go through the draft and the review, and the reviewer's list names each one. "Preview as student" shows the saved draft in the student's own lesson and quiz parts, with every step open. It calls no student endpoint and saves nothing. Each step in the editor now has two lines, so names are not cut off.
- Not done: the real upload (needs storage), captions (needs the video host, D33), a description for each lesson.
- Next step: ask the user about the video host; most of what is left needs it.
- Files touched: frontend/src/features/admin/online-courses, frontend/src/app/admin/online-courses/[code]/preview, frontend/src/features/learning (parts shared with the preview), frontend/src/mocks/phase2, frontend/src/messages/en.json, frontend/e2e/online-staff.spec.ts, docs/api-contract.md, docs/guides.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (813 passed), learning, staff, certificate, search and journey browser tests ✓ (39 passed), builds with the LMS flag on and off ✓, editor and preview looked at in 1280 and 375 px, axe ✓. Advisor: one test and one contract gap, both fixed.
- Blockers / questions: none new. 50 MB and 10 files are proposed limits.
- Requests for backend: review "Course studio" in the contract: `POST` and `GET .../files`, `files` in each step, `captions` in the detail, `kind: "file"` in `changes`. A file must be uploaded before the draft can be sent, and its content must never change after that.

## 2026-12-28 | Reviewer sees what changes in an online course (part of P3.5-01) | done on mocks

- Branch: main.
- Done: each course waiting for review now lists every difference from the version learners see: modules, lessons and quizzes added, removed or renamed, a new order, each question, missing captions, and each rule. A changed right answer (old and new) and certificates without approval stand out in orange. The server works out the list, so a note cannot hide a change. The sample tax course now has a real change waiting.
- Not done: the old text of a changed question next to the new one.
- Next step: attach files and captions in the course editor (needs a contract draft first).
- Files touched: frontend/src/features/admin/online-courses, frontend/src/mocks/phase2/{studio,studio-changes,studio-seed,published}.ts and tests, frontend/src/messages/en.json, frontend/e2e/online-staff.spec.ts, docs/api-contract.md, docs/guides/trainer-management.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (806), learning, staff, certificate, search and journey browser tests ✓ (38), builds with the LMS flag on and off ✓, review list looked at in 1280 and 375 px. Advisor: found five faults, all fixed, then push. The orange line for a changed right answer is tested as data, not looked at in a browser.
- Blockers / questions: may a trainer switch off certificate approval? The reviewer now sees it.
- Requests for backend: `changes` in `GET /api/admin/online-courses` (replaces the request for a list of removed steps).

## 2026-12-28 | Course editor: rename, remove and add quizzes (part of P3.1-07, P3.4-03) | done on mocks

- Branch: main.
- Done: on the Lessons tab a trainer can rename a lesson or quiz, remove one (with a warning) and add a quiz to any module. The free preview lesson and the final quiz cannot be removed. Learners see the change once it is approved. A student whose open quiz was removed now gets the "not found" page instead of a "try again" that can never work. The mock refuses two questions with the same id.
- Not done: captions, files and replacing a video in the editor. The review does not list what was removed. The text about an email in the certificate dialog stays: the contract says the API sends it, the mocks do not.
- Next step: ask the user which open answer to work on; most of what is left needs one.
- Files touched: frontend/src/features/admin/online-courses, frontend/src/features/learning/components/QuizPlayer.tsx, frontend/src/mocks/phase2/{studio,studio-seed}.ts and tests, frontend/src/messages/en.json, frontend/e2e/online-staff.spec.ts, docs/api-contract.md, docs/guides/trainers.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (798), learning, staff, certificate, search and journey browser tests ✓ (37), builds with the LMS flag on and off ✓ (before a last change to one style class), editor at 375, 768 and 1280 px and axe ✓. Advisor: push; both small findings fixed. Not tested: the page shown when a quiz is removed while a student has it open.
- Blockers / questions: none new.
- Requests for backend: review the change in "Course studio" of the contract: `stepIds` is now `steps: [{ id, title }]`, a step left out is removed, and a `new-` step id is a new quiz. Please add a list of removed steps to the review.

## 2026-12-28 | Online learning: PDF view, tests, guides, accessibility (P3.3-05, P3.5-07, 08, 09, 11) | frontend parts done on mocks

- Branch: main. Built by four subagents and the main session.
- Done: "View" opens a lesson PDF in the page, where the browser can show one. 38 tests try to get round the access rules, and none got through for bought, given or pass courses. A browser test goes from buying a course to a valid certificate. Draft guides for trainers, Trainer Management and the Administrator, and a support section in the runbook. Six dropdowns in the course editor now have a name for screen readers.
- Fixed: the type check failed on GitHub since Khmer was switched off (`lib/seo.ts`). The local check used an old cached result; `pnpm typecheck` no longer uses the cache.
- Not done: Lighthouse, slow connection, real video. The sample student's pass (14 Jan 2027) and AI course (16 Mar 2027) never end, on purpose, so the demo keeps working. A lesson cannot be renamed or removed, a new module cannot get a quiz, and captions and files cannot be added in the course editor.
- Next step: the course editor gaps.
- Files touched: frontend/src/features/learning/components/{PdfView,LessonPlayer}.tsx, frontend/src/features/admin/online-courses, frontend/src/lib/seo.ts, frontend/package.json, frontend/src/mocks/phase2/{online-access.test,learning}.ts, frontend/e2e/online-journey.spec.ts, frontend/src/messages, docs/guides, docs/runbook.md.
- Checks: lint ✓, typecheck ✓ (without cache), unit tests ✓ (795), learning, staff, certificate, search and journey browser tests ✓ (36), builds with the LMS flag on and off ✓, axe on the learning and course editor pages at 1280 and 375 px (only the red menu text of D13 is left).
- Blockers / questions: does a student keep the certificate after a refund or after staff remove access? The mock keeps it. May a trainer switch off certificate approval? The review shows no warning.
- Requests for backend: say in the contract what happens to a certificate after a refund.

## 2026-12-28 | Working QR code on online certificates | done on mocks

- Branch: main.
- Done: the QR code on `/learn/certificates` and in the sample PDF is now real and opens the check page. New package, approved by the user: `uqr` (MIT, no dependencies), because the page and the PDF both need the grid of a QR code.
- Not done: a QR code in the sample PDF of batch certificates (the real PDF is backend, P2.5-08).
- Next step: ask the user.
- Files touched: frontend/package.json, frontend/pnpm-lock.yaml, frontend/src/features/learning/components/CertificatesPage.tsx, frontend/src/mocks/phase2/{certificate-pdf,certificates}.ts, frontend/src/messages, frontend/e2e/learning.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (756), learning and certificate browser tests ✓ (23), builds with the LMS flag on and off ✓. The codes on the desktop page, the phone page and in the PDF were read by a QR reader program and gave the right link. Not checked: a real phone or a printed page. Advisor: push.
- Blockers / questions: none.
- Requests for backend: `verificationUrl` must use the public site address, because a printed code cannot be corrected.

## 2026-12-28 | P3.4-08 Online certificate template | proposed on mocks

- Branch: main.
- Done: the online certificate on `/learn/certificates` now says it is for an online course and shows the course code, the finish date, the issue date and a line for the signature. "Download PDF" gives a sample PDF with the same layout, marked as sample data; staff get REVOKED on a revoked one. Long names get smaller so nothing is cut off.
- Not done: the real PDF with a Khmer font and a working QR code (backend), the signature, and the approval by the Academic Team. The QR code on the page is still a drawing; a real one needs a new package or an image from the API.
- Next step: ask the user.
- Files touched: frontend/src/mocks/phase2/{certificate-pdf.ts,certificate-pdf.test.ts,certificates.ts,learning.ts}, frontend/src/features/learning/components/CertificatesPage.tsx, frontend/src/messages, frontend/e2e/learning.spec.ts, docs/api-contract.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (756), learning and certificate browser tests ✓ (23), builds with the LMS flag on and off ✓, page looked at on 375 and 1280 px, PDF looked at. The long-name fix came after the full run; lint, typecheck and the certificate browser test ran again. Advisor: no security, access or date fault.
- Blockers / questions: who signs (D27)? Does the Academic Team approve this layout?
- Requests for backend: review the online part of `GET /api/certificates/:number/pdf`.

## 2026-12-28 | Khmer switched off for now (user request) | done

- Branch: main.
- Done: the site is English only. The language switcher is gone, old `/km` links open the same page in English, and the sitemap lists English pages only. The trainer invitation no longer asks for a language and sends "en". `messages/km.json` stays and must keep matching `en.json`. To switch Khmer on again, put `"km"` back in `locales` in `frontend/src/i18n/routing.ts` and update the search test in `e2e/staff-forms.spec.ts`.
- Next step: ask the user about the online certificate template (P3.4-08).
- Files touched: frontend/src/{i18n/routing.ts,proxy.ts,app/sitemap.test.ts}, frontend/src/components/site/LocaleSwitcher.tsx, frontend/src/features/admin/trainers/TrainerAccess.tsx, frontend/e2e/staff-forms.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (754), staff form and trainer browser tests ✓ (4), build ✓.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-28 | P3.4-07 Certificates for online courses | frontend done on mocks

- Branch: main.
- Done: a student who passes the final quiz of an online course now shows in "Ready to issue" on `/admin/certificates`, beside the batch students. The Administrator issues it there, which is the approval, and can revoke it. The student then sees it on `/learn/certificates`, downloads it and the QR link verifies. A course with approval switched off issues by itself. The learner page no longer promises an approval in that case.
- Not done: the certificate template for online courses (P3.4-08) and the email (backend).
- Next step: ask the user.
- Files touched: frontend/src/mocks/phase2/{certificates,lms-certificates,learning,store}.ts, frontend/src/features/admin/certificates, frontend/src/features/learning/{api.ts,components/CertificatesPage.tsx}, frontend/src/messages, frontend/e2e/admin-certificates.spec.ts, docs/api-contract.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (754), learning, staff and certificate browser tests ✓ (29), builds with the LMS flag on and off ✓, staff page looked at on 375 and 1280 px and learner page on 375 and 1280 px. The advisor found three faults (issuing could hang behind an overdue order, two changes at once could reuse a number, a completion could be lost after a failure); all fixed with a test each. Not checked: a screen reader.
- Blockers / questions: is `CMP-YYYY-NNNNNN` fine as the reference of a finished online course? One new Khmer sentence needs a reader.
- Requests for backend: review "Online courses" in the certificates section.

## 2026-12-28 | Admin menu in categories (user request) | done

- Branch: main.
- Done: the admin menu is split into People, Teaching, Online learning, Sales and Office, which open and close. The category of the current page is open. A closed one shows the sum of its red numbers. A category with one item for that role has no heading, so the Accountant and trainers keep a short plain menu.
- Next step: ask the user about issuing online certificates (P3.4-07).
- Files touched: frontend/src/features/admin/{nav.ts,nav.test.ts,components/AdminShell.tsx}, frontend/src/messages/en.json, frontend/e2e/{admin-lists,logout}.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (747), staff, logout and certificate browser tests ✓ (47; the Finance queue test needs unused sample payments, so restart the dev server if it fails), build ✓, looked at as Administrator, Trainer Management and Accountant, and on a phone. Not checked: a screen reader.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-28 | P3.2-09 Give a course by hand | frontend done on mocks

- Branch: main.
- Done: "Give access" on `/admin/course-access`. The Administrator chooses a student, a course, a last day (or ticks "No end date") and a reason, which goes to the audit log. The course opens for the student at once. A gift is its own row: extending or removing it changes nothing the student paid for, and after it ends the student can buy the course. Giving closes unpaid orders for the course.
- Not done: giving the learning pass by hand; an email to the student.
- Next step: ask the user. All 14 screens of D58 and this task are built; the rest of Phase 3 needs a decision, the video host (D33) or the backend.
- Files touched: frontend/src/features/admin/course-access, frontend/src/mocks/phase2/{access-grants,course-access,learning}.ts, frontend/src/messages/en.json, frontend/e2e/online-staff.spec.ts, docs/api-contract.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (746), learning and staff browser tests ✓ (23), builds with the LMS on and off ✓, looked at in 375, 768 and 1280 px. Advisor review: three small faults found and fixed (pay link after extending a gift, two gifts at once, a note on sample accounts). Not checked: a screen reader.
- Blockers / questions: may the pass be given by hand too?
- Requests for backend: review `POST /api/admin/course-access` in "Course access".

## 2026-12-28 | P3.0-07e, j follow-up: approved changes reach learners, free courses open | done on mocks

- Branch: main.
- Done: approving a course change now publishes its lessons, quizzes and rules to the student pages. Finished lessons stay finished and the free lesson stays the same. A quiz without a daily limit shows no try count. A course that costs $0 (member discount of 100%) opens at once, without a payment.
- Not done: the video file is still not sent anywhere (no video host, D33). A course that does not ask for approval still waits for it: nothing issues online certificates yet (P3.4-07). The public catalog and the results page still count the first version of a course.
- Next step: giving access by hand (P3.2-09), or the next open Phase 3 task.
- Files touched: frontend/src/mocks/phase2/{published,learning,learning-orders,quizzes,studio,studio-seed,course-access,checkout-store}.ts, frontend/src/features/learning, frontend/src/messages, docs/api-contract.md.
- After the advisor review: a finished lesson stays finished when the watch rule goes down and up again; a quiz that gets locked while a try is open now says so, and keeps the try.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (740), learning and staff browser tests ✓ (22), builds with the LMS on and off ✓. Not checked: a screen reader.
- Blockers / questions: two new Khmer texts on the quiz page need a reader.
- Requests for backend: a course order can answer `payToken: null`; `triesPerDay` and `triesLeft` can be null.

## 2026-12-28 | P3.0-07e, i, j, k, l: online payments, course studio and course access | done on mocks

- Branch: main.
- Payments (07e): `/learn/courses/[code]/checkout` and `/learn/pass/checkout`, KHQR and bank transfer, on the shared pay link. Access follows from the paid orders. After an advisor review: the method cannot change while a transfer is being sent, a renewal keeps its grace days while Finance checks it and counts from the day the transfer was sent, and an unpaid order gets a new price.
- Staff side: `/admin/online-courses` (list, approve, send back), the course editor (lessons, quizzes, completion, price read-only), results, and `/admin/course-access` (extend by 30 days, remove, both with a reason in the audit log). The student pages follow both decisions, and a refund ends an extension too.
- Differs from the canvas: the studio is in the admin portal, not behind its own green sidebar; no "I have paid" button (D54); no Undo after a decision; no "New course" (its code needs D34); no Preview link (staff cannot open the learner pages); the missing captions are English, as the catalog promises.
- Mock limits: approving changes only the state, not what learners see; the video file is not sent anywhere (no video host, D33); a 100% member discount would open an order of $0.
- Next step: giving access by hand (P3.2-09), or the next open Phase 3 task.
- Files touched: frontend/src/features/{learning,checkout,admin/online-courses,admin/course-access}, frontend/src/app/admin/{online-courses,course-access}, frontend/src/app/[locale]/(learn)/learn/**/checkout, frontend/src/mocks/phase2, frontend/src/lib/{api/phase2,auth/permissions}.ts, frontend/src/messages, frontend/e2e/{learning,online-staff}.spec.ts, docs/{api-contract,sitemap}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (735), full browser suite ✓ (89), then the 27 learning, staff, checkout and certificate tests again after the last access fixes ✓, builds with the LMS on and off ✓, staff pages looked at in 375/768/1280 px. Advisor review: four access faults found, fixed and confirmed. Not checked: a screen reader.
- Blockers / questions: please confirm D15, D35, D37, D41, D42, D43 and D55, 48 hours to pay, and the `ONL-` and `PASS-` references. Khmer texts need a reader.
- Requests for backend: review the order endpoints, "Course studio" and "Course access" in `docs/api-contract.md`. The suggested refund does not apply D43 (7 days, under 20% watched) yet.

## 2026-12-28 | P3.0-07g, P3.0-07h follow-up: advisor findings | done on mocks

- Branch: main.
- Done: the quiz bar no longer says "Try 0 of 3" the day after a failed try. The certificates page no longer sends a student to a course they lost: `next` skips locked courses, unless the certificate waits for approval (contract draft updated). In the mocks, a student can download only the online certificates in their own list. New tests for these, and for a revoked online certificate (409 for the student, 200 for staff).
- Next step: P3.0-07e, the payment pages (`Checkout.dc.html` and `CheckoutPass.dc.html`).
- Files touched: frontend/src/features/learning/{format.ts,format.test.ts,components/QuizPlayer.tsx}, frontend/src/mocks/phase2/{learning,learning.test,certificates}.ts, docs/{api-contract,progress}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (685), learning and certificate browser tests ✓ (19)
- Blockers / questions: please confirm the quiz rules: three tries a day, no answers shown after the last try of the day, only the score after a failed final quiz. D40 and D41 have no decision file.
- Requests for backend:
  - `GET /api/verify/:token` lists `startsAt` and `endsAt` as always present, but online certificates have no class dates. Proposal: leave both out for online certificates, as the mock does.
  - The contract does not say how the staff certificate list, revoke and report treat online certificates. In the mocks, the list and issued counts leave them out and revoke answers 404. Proposal: cover them in the same endpoints, together with P3.4-07.

## 2026-12-25 | Main nav: My learning link | done

- Branch: main (not committed).
- Done (user request): added "My learning" (`/learn`) to the main header navigation on desktop and the mobile menu, between About and Membership, behind the LMS flag.
- Responsive fix: with the LMS flag on, the header uses the hamburger menu below `xl` so the five nav items never collide at 1024 px; LearnNav uses the same breakpoint. With the flag off, the header stays at `lg`.
- Updated: frontend/src/components/site/{nav-items.ts,nav-items.test.ts,SiteHeader.tsx,MobileNav.tsx}, frontend/src/app/[locale]/(learn)/layout.tsx, frontend/src/features/learning/components/LearnNav.tsx, frontend/e2e/learning.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (682), learning + header-search + member-look browser tests ✓ (19), visual check at 375/1024/1280 px in English and Khmer at 1280 px.

## 2026-12-25 | Account menu: remove duplicate links | done

- Branch: main (not committed).
- Done (user request): removed "My enrollments" and "My membership" (and the guest "Become a member") from the header account menu. It now shows My account, My learning when the LMS flag is on, then Log out.
- Updated: frontend/e2e/member-look.spec.ts and removed the unused `Nav` strings in English and Khmer.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (680), member-look browser tests ✓, visual check of the account menu.

## 2026-12-25 | P3.0-07h Online LMS: certificates | done on mocks

- Branch: main (not committed).
- Built: `/learn/certificates` (canvas screen 8): each issued online certificate as a preview with the student, course, trainer, date, number and sample QR; status (Valid/Revoked with revoke date), Download PDF, Copy the check link with copied/failure feedback, and the check-link note. Next-course section shows progress bars and counts for lessons, module quizzes, final quiz and Academic Team approval, with Resume the course linking to the next step or Open the course while awaiting approval. Empty state links to the library. English and Khmer.
- Revoked certificates hide download and copy and explain that the certificate is no longer valid. The QR is a decorative sample, labelled "Sample verification code".
- Mocks: `CERT-2026-00012` (IT2601-201, 6 lessons, 2 quizzes) issued for students who completed IT; `next` is AI2601-201 with 7/12, 2/3, 0/1 and 0/1; waiting account gets no certificate yet and the awaiting-approval copy; empty account gets the empty state. Phase 2 verify-token, verify-number and certificate PDF mocks also serve online certificates; revoked numeric PDF returns 409.
- Next step: P3.0-07e, the payment pages (`Checkout.dc.html` and `CheckoutPass.dc.html`), or P3.0-07i, Trainer studio sidebar.
- Files touched: frontend/src/features/learning/{api.ts,format.ts,components/CertificatesPage.tsx}, frontend/src/app/[locale]/(learn)/learn/certificates/page.tsx, frontend/src/mocks/phase2/{lms-certificates,learning,learning.test,certificates,access.test}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/learning.spec.ts, docs/{api-contract,sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (680), learning browser tests ✓ (13), visual check at 375/768/1280 px and keyboard focus/Enter. Full browser suite on mocks: 79 of 80 in one run (student-flow login timed out), then that test passed alone. Not checked: a production build, a screen reader.
- Blockers / questions: Khmer texts need a reader.
- Requests for backend: review `GET /api/me/learning/certificates` and Phase 2 PDF/verify handlers accepting online certificates in `docs/api-contract.md` (Phase 3 draft).

## 2026-12-25 | P3.0-07g Online LMS: module quiz | done on mocks

- Branch: main (not committed).
- Built: `/learn/courses/[code]/quizzes/[id]` (canvas screen 7): question-by-question quiz with single and multiple choice, autosaved answers, reload back to the first unanswered question, hand-in confirmation, results with right/wrong review and "look again" topic, retry while tries remain, next step after a pass. The final quiz stays locked until every other step is done and shows only the score when failed. English and Khmer.
- Sample only: the trainer's Deck quiz is real; every other quiz uses clearly labelled placeholder questions (one of each kind D40 allows) until P3.0-07j builds the editor. No timer or shuffle yet.
- Mocks: tries are kept per student and quiz with a copy of the quiz at start; three tries a day by Phnom Penh time; passing the final quiz completes the course and moves the certificate to `awaiting_approval`.
- Shared: `PlayerBar` extracted from the lesson player for the quiz header.
- Next step: P3.0-07h, certificates (`Certificates.dc.html` in the canvas), or P3.0-07e, the payment pages.
- Files touched: frontend/src/features/learning/{api.ts,components/{QuizPage,QuizPlayer,PlayerBar,LessonPage,LessonPlayer}.tsx}, frontend/src/app/[locale]/(learn)/learn/courses/[code]/quizzes/[id]/page.tsx, frontend/src/mocks/phase2/{quizzes,quizzes.test,quiz-questions,learning,access.test}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/learning.spec.ts, docs/{api-contract,sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (674), learning browser tests ✓ (11). Not checked: the rest of the browser tests, a build, a screen reader.
- Blockers / questions: Khmer texts need a reader. D40 and D41 are still proposed defaults.
- Requests for backend: review the quiz endpoints and rules added to `docs/api-contract.md` (draft, Phase 3).

## 2026-12-25 | P3.0-07f Online LMS: lesson player | done on mocks

- Branch: main (not committed).
- Built: `/learn/courses/[code]/lessons/[id]` (canvas screens 6 and 9): sample player with position, speed, captions and data saver; progress saved every 10 seconds, on pause and on leaving; resume; lessons by module; previous and next; file downloads; a locked page with the price or pass. "Resume" and "Start" no longer open "not found". English and Khmer.
- Differs from the canvas: the page sits in the same frame as the other learning pages, not edge to edge (user request); phones also get the speed, captions and position controls; no "MB left" figure, since nothing gives that number.
- Sample only: a clock with drawn slides stands in for the video (D33, D58). The quality choice does nothing yet.
- Mocks: finished steps are now kept by id, and the certificate numbers are computed from them. Watched time is limited by the time that really passed.
- Not done: quiz links open "not found" until P3.0-07g. PDFs download but do not open in the page (P3.3-05). Playback tokens and "video not ready" wait for the video host (P3.3-02).
- Next step: P3.0-07g, the module quiz (`Quiz.dc.html` in the canvas), or P3.0-07e, the payment pages.
- Files touched: frontend/src/features/learning/**, frontend/src/app/[locale]/(learn)/**, frontend/src/mocks/phase2/{learning,learning.test,access.test,certificates}.ts, frontend/src/lib/api/documents.ts, frontend/src/features/admin/certificates/{api.ts,CertificatesScreen.tsx}, frontend/src/features/account/components/MyCertificates.tsx, frontend/src/messages/{en,km}.json, frontend/e2e/learning.spec.ts, docs/{api-contract,sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (662), learning browser tests ✓ (9), certificate and Phase 2 flow browser tests ✓ (17; the KHQR refund test failed once with "We could not get your QR code" while other tests ran beside it, then passed 2 of 2 alone; cause not found). Side margins measured on seven learning addresses at 375, 768, 1024, 1280 and 1512 px. Advisor on the contract, then a four-agent review: every confirmed finding fixed. Production build with the LMS flag on ✓. Not checked: the rest of the browser tests, a screen reader
- Blockers / questions: D33, D39, D41 and D43 are still proposed defaults. Khmer texts need a reader.
- Requests for backend: the three lesson endpoints in the Phase 3 draft, above all the limit on watched time in `PUT .../progress`.

## 2026-12-25 | P3.0-07d Online LMS: learning pass page | done on mocks

- Branch: main (not committed).
- Built: `/learn/pass` (canvas screen 4): offer, courses in the pass, courses sold on their own, comparison with one course and the membership. States: no pass, paid, payment due, cancelled, ended, not on sale, access removed. English and Khmer.
- Differs from the canvas: "Stop any time. Nothing is charged automatically" replaces "Cancel any time" (manual renewal is the D55 default and there is no way to cancel a pass yet), the certificate cells say "in courses that give one", and the membership column names its price and says its discount is not for the pass (D35).
- Also fixed: My learning says "Paid until" instead of "Renews" and links to the pass page; the Khmer course page wrote an English "and" in lists; the Training menu marks the right link after "Apply filters".
- Not done: "Get the pass" and "Renew the pass" open "not found" until P3.0-07e. The library banner still says "Cancel any time".
- Next step: P3.0-07e, paying for a course and for the pass (`Checkout.dc.html` and `CheckoutPass.dc.html` in the canvas). Its contract must return the open order when a pass payment is already open, and refuse a second payment while one is under review.
- Files touched: frontend/src/features/learning/**, frontend/src/app/[locale]/(learn)/learn/pass/page.tsx, frontend/src/app/globals.css, frontend/src/mocks/phase2/learning{,.test}.ts, frontend/src/components/site/nav-items{,.test}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/learning.spec.ts, docs/{api-contract,sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (649), learning and catalog browser tests ✓ (12), production build with the LMS flag on ✓. Looked at 375, 768, 1280 and 1440 px, and Khmer at 375 and 1280 px. Advisor and a four-agent review: every confirmed finding fixed. Not checked: the rest of the browser tests, a build with the LMS flag off, a screen reader
- Blockers / questions: Khmer texts need a reader. D35, D37, D38 and D55 are still proposed defaults.
- Requests for backend: `renewalPriceCents` in `LearningPass`; `accessPeriod` and `published` in `LibraryCourse`. Does a pass open a course whose access an Admin took away?

## 2026-12-25 | Catalog: format moved into the filters | done

- Branch: main (not committed).
- Done (user request): the format pills under the search box on `/courses` are now a "Format" group (one choice) at the top of the filters, in the side panel and the phone sheet. The `format` URL parameter is unchanged.
- Files touched: frontend/src/features/catalog/components/{Controls,FilterForm}.tsx, frontend/src/app/[locale]/(public)/courses/page.tsx, frontend/src/messages/{en,km}.json, frontend/e2e/learning.spec.ts.

## 2026-12-25 | Training menu: fewer course links, Video courses added | done

- Branch: main (not committed).
- Done (user request): "Video courses" in the Training menu, desktop and phone, behind the LMS flag. English and Khmer. "Short courses" and "Long-term courses" are gone from the menu; "All courses" lists both, with the Duration filter.
- Files touched: frontend/src/components/site/nav-items{,.test}.ts, frontend/src/messages/{en,km}.json.

## 2026-12-25 | Catalog cards: shorter and wider | done

- Branch: main (not committed).
- Done (user request): the grid cards on `/courses` no longer show the trainer, the colored cover is shorter (116 px, was 150), and the filters and results area is wider on large screens (88rem, the rest of the site stays 75rem). List view still names the trainer.
- Files touched: frontend/src/app/[locale]/(public)/courses/page.tsx, frontend/src/features/catalog/components/{CourseViews,VideoViews,CourseParts,Controls}.tsx, frontend/src/messages/{en,km}.json.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (637). Looked at 375, 1280 and 1490 px.

## 2026-12-25 | P3.0-07b, P3.0-07c Online LMS: library and course page | done on mocks

- Branch: main (not committed).
- Built: `/learn/library` (search, department and access filters in the URL, pass offer) and `/learn/courses/[code]` (facts, syllabus with free, locked, open and done steps, price or access, how the pass relates). English and Khmer. Same page heights as the canvas at 1440 and 375 px before the header change.
- User requests: the learning pages now use the site header with the real logo, and only the menu items differ (this replaces the header of the canvas). `/courses` also lists the video courses behind the LMS flag: a "Video course" format, one after every two scheduled courses in the start-date sort.
- Fixed after review: search box follows the address, focus after "Show all courses", ended and revoked access named in the library, a certificate stays linked after access ends, granted courses in "Your access", no pass note while the pass is not on sale.
- Fixed after the second review: the course page shows an earned or waiting certificate in every access state, "Buy it again" only after an expired purchase, "10 questions" is no longer cut off, refunded access has its own value, trainers have an id. Catalog cards: badges on one line, video courses show the trainer like the other cards.
- Known: the red of the active menu item (4.05:1) is below AA on the whole site.
- Dropped: `GET /api/me/learning-pass`, which only the old header used.
- Not done: buying, lessons, quizzes, the pass page and certificates open "not found" until their screens are built. Site search does not find video courses yet.
- Next step: P3.0-07d, the learning pass page (`Pass.dc.html` in the canvas).
- Files touched: frontend/src/features/{learning,catalog}/**, frontend/src/app/[locale]/{layout.tsx,(learn)/**}, frontend/src/components/site/{SiteHeader,SiteChrome,MainNav}.tsx, frontend/src/app/globals.css, frontend/src/mocks/phase2/{learning,learning.test,course-prices,access.test}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/learning.spec.ts, docs/{api-contract,sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (637), browser tests ✓ (71 of 72 in the full run; the last one, in admin-lists, counted rows and broke when old test data filled a second page, fixed and passing), build with the LMS flag off ✓ and on ✓
- Blockers / questions: visitors must sign in before they can read a video course page. D37 proposes 90 days of access and the canvas says 6 months; the mocks follow the canvas.
- Requests for backend: `GET /api/me/online-courses/:code` and the online courses in `GET /api/courses` in `docs/api-contract.md`.

## 2026-12-25 | P3.0-06, P3.0-07a Online LMS: setup, header and My learning | done on mocks

- Branch: main (not committed).
- Done: decided with the user to build the 14 screens of the online LMS canvas on mocks, flag off (D58). Added the `LMS` flag, the scope notes, the first draft Phase 3 contract entries and a task list of the screens (P3.0-07a to l).
- Built: `/learn` (My learning) with its own header and no footer. It shows the last lesson, course progress, what is missing for the certificate, and how the student has access. Loading, empty, error, signed-out, staff and ended-access states. English and Khmer. Links to it in the account menu and account tabs.
- Matches the canvas: same page height at 1440 and 375 px, and a pixel comparison at 1440 px shows only font smoothing and the sample name.
- Not done: links to the library, certificates, course and lesson pages open "not found" until those screens are built (P3.0-07b onwards).
- Next step: P3.0-07b, the video course library (`Library.dc.html` in the canvas).
- Files touched: frontend/src/features/learning/**, frontend/src/app/[locale]/{layout.tsx,(learn)/**}, frontend/src/app/{globals.css,robots.ts}, frontend/src/components/site/{SiteChrome,AccountMenu}.tsx, frontend/src/features/account/components/AccountShell.tsx, frontend/src/lib/{features.ts,auth/routes.ts}, frontend/src/mocks/phase2/{learning,learning.test,index,access.test}.ts, frontend/src/messages/{en,km}.json, frontend/public/sample-lesson-thumbnail.png, frontend/next.config.ts, frontend/e2e/learning.spec.ts, .env.example, CLAUDE.md, AGENT.md, PLAN-PHASES-2-4.md, docs/{api-contract,sitemap,progress}.md, docs/decisions/2026-12-25-D58-start-phase-3-on-mocks.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (618), Playwright ✓ (69), build with the LMS flag off ✓ (`/learn` is a 404). Looked at 375, 768 (before the last fixes) and 1440 px, and Khmer at 1280 px. Advisor review: 7 findings, 6 fixed. Not checked with a screen reader.
- Blockers / questions: the design says the pass "Renews", but passes may be paid by hand each month, as for membership. The Khmer text needs a native reader.
- Requests for backend: review "Phase 3 online learning endpoints (D58 draft)" in `docs/api-contract.md`.

## 2026-12-25 | T2.9b follow-up: member Home on the real Home page | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done: `/` shows an active member their own Home: greeting, status, member ID, plan, next two enrollments, a recommended course and three more at the API's member price. Guests, normal accounts, expired members and staff keep the public page. English and Khmer. The prototype page `/dev/member-home` and its header are deleted.
- No flash: the browser keeps a note (`aa_member`, no personal data) that its visitor is a member, read before the first paint. Login sets it, logout and an ended membership clear it. The API still decides.
- Faster: Home asks for the next nine open courses, not the whole catalog, and does not wait for the membership answer.
- Fixed: after a logout in another tab, the member look goes away on the next page change.
- Not done: the recommended course is the featured one, or the next open one; nothing in the contract recommends per student. Course titles and trainers come from the static catalog until T3.8.
- Next step: Phase 3 entry gate (P3.0-01), or connect Home when the backend is ready.
- Files touched: frontend/src/features/member-home/**, frontend/src/features/auth/components/AuthForms.tsx, frontend/src/lib/auth/session.tsx, frontend/src/components/site/{InlineScript,AccountMenu}.tsx, frontend/src/app/[locale]/layout.tsx, frontend/src/app/[locale]/page.tsx, frontend/src/features/{membership/{remembered,useMembership}.ts,catalog/components/CoursePrice.tsx}, frontend/src/messages/{en,km}.json, frontend/src/messages/messages.test.ts, frontend/e2e/{member-home,member-look}.spec.ts, docs/{progress,sitemap}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (613), Playwright ✓ (67), builds with flags on and off ✓. Looked at 375, 768 and 1280 px. Advisor: 2 reviews, medium findings fixed. Not checked with a screen reader.
- Blockers / questions: the design says "Renews", but a member pays each month by hand. The Khmer text needs a native reader. If another account signs in from a second tab, an open page keeps the first name until a reload.
- Requests for backend: none.

## 2026-12-24 | Open frontend-only tasks of Phases 1 and 2 | 9 of 10 done on mocks, 1 blocked

- Branch: main (direct push, as agreed with the user).
- Done: checked T3.6b, T5.4, P2.1-09, P2.3-12, P2.4-07, P2.5-02, P2.5-10, P2.5-12 and P2.5-13 against their plan lines in a browser, and ticked them. Their integration tasks stay open.
- Built (P2.3-12): the staff payments list filters by status, method, course and date. The filters are in the address and the export follows them. They never narrow the verification queue.
- Fixed (P2.4-07): editing a promotion that was just paused could switch it back on, because the old form came back. "New promotion" opened with the last one filled in. An empty save focused a checkbox instead of the name. The price check and course picker refused courses missing from the public sample catalog. A promotion that names a deleted course can be paused.
- Fixed (T5.4): an untouched new course form no longer asks about unsaved changes, and a refused save shows a message above the form.
- Fixed (P2.5-02): when a student leaves the batch while marks or results are unsaved, the list reloads, the other entries stay and the next save works.
- Fixed (T3.6b): the Membership page shows its description in search. "Try again" on the error pages now loads the page again.
- Fixed (P2.5-10): "Check a certificate" is in the About menu when the certificates flag is on. A number made of dots answers "not found".
- Not done: T3.5c (course outline PDFs) needs the files from the Academy and two URL fields from the backend.
- Next step: Phase 3 has an entry gate (P3.0-01) that needs the Phase 2 sign-off, decisions D33 to D43 and pilot videos.
- Files touched: frontend/src/features/{admin/{payments,promotions,courses,trainer-portal,registrations},certificates,search}/**, frontend/src/components/site/nav-items{,.test}.ts, frontend/src/app/[locale]/**/error.tsx, frontend/src/mocks/phase2/promotions{,.test}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/{admin-payments-filters,staff-forms}.spec.ts, PLAN.md, PLAN-PHASES-2-4.md, docs/{progress,sitemap}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (610), Playwright ✓ (59), builds with flags on and off ✓. Payment filters checked at 375, 768 and 1280 px. Advisor and code review: 5 findings, all fixed. Not checked with a screen reader.
- Blockers / questions: the backend's outline and administrative details URL fields are not in the contract yet.
- Requests for backend: when a promotion is changed, accept course codes it already has even if the course was deleted, or staff cannot pause it. Add the two PDF URL fields to `GET /api/courses/:code` (T3.5c).

## 2026-12-24 | Compare the backend API document with the contract | done, waiting for backend

- Branch: main (not committed).
- Done: compared the coworker's API document (version 1.0) with `docs/api-contract.md`, the frontend code, the decisions and the project plan PDF. 18 of 133 contract endpoints have the same method and path, and none can be connected yet. The differences are in `docs/backend-alignment.md`.
- Not done: the backend code was not checked, because it is not in this repository. No frontend code or contract change.
- Next step: go through sections 1, 2 and 6 of `docs/backend-alignment.md` with the backend developer, then record the answers in `docs/decisions/`.
- Files touched: docs/backend-alignment.md, docs/progress.md.
- Checks: not run, documents only.
- Blockers / questions: Bakong or ABA PayWay (D54 says Bakong); how courses and batches map to one code; TypeORM or Prisma.
- Requests for backend: everything in `docs/backend-alignment.md`, starting with section 1. Please also share the code or `openapi.json`.

## 2026-12-24 | Hover effect on Home links, frontend | done

- Branch: main (direct push, as agreed with the user).
- Done: "View profile" on the Home trainer cards moves its arrow and brightens its underline on hover. The "View all" arrows above trainers and events move forward instead of tilting.
- Next step: none.
- Files touched: frontend/src/features/home/components/{TrainerHighlightsSection,UpcomingEventsSection}.tsx.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (595), production build ✓. Hover checked in a browser at 1280 px. Playwright not run locally; CI runs it.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-24 | Page animation when opening a page, frontend | done

- Branch: main (direct push, as agreed with the user).
- Done: on public and account pages, the blocks on screen rise into place when a page is opened from another page, also with Back. Loading placeholders stay still, and the content that replaces them rises in. Asked for by the user. No animation with reduced motion; the staff portal is unchanged.
- Next step: none.
- Files touched: frontend/src/components/site/ScrollReveal.tsx, frontend/e2e/page-entrance.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (595), Playwright ✓ (54), builds with flags on and off ✓. Checked at 375 and 1280 px in Chromium only.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-24 | P2.6-03 Security scan findings F3 to F8, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done (F3 to F5): the "was deleted" message on the events, trainers and courses pages comes from the delete itself, not from the address, so a link cannot put text there.
- Done (F6): CSV exports also guard formulas after a semicolon, tab or line break. A line that starts with `-` in a message gets a `'` in front.
- Done (F7): the certificate check takes only letters, digits, `-` and `_` from a pasted link, and at most 500 characters.
- Done (F8): staff and account pages are sent with `Cache-Control: private, no-store`, and a signed-in page that the browser brings back loads again. A second click on Log out no longer shows a failure by mistake.
- Next step: scan the backend's payment and certificate code when it is in this repository (P2.6-03).
- Files touched: frontend/next.config.ts, frontend/src/lib/auth/session.tsx, frontend/src/components/admin/csv{,.test}.ts, frontend/src/features/certificates/{parse,parse.test}.ts, frontend/src/features/certificates/components/VerifyScreen.tsx, frontend/src/features/admin/{components/deletedNotice.ts,courses,events,trainers}, frontend/src/app/admin/{courses,events,trainers}/page.tsx, frontend/e2e/{deleted-notice,logout}.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (595), Playwright ✓ (54), builds with flags on and off ✓. On a production build: Back after logout goes to login on staff and account pages with the browser's page cache on, and the crafted certificate link stays on the site. Independent review: 1 low finding, fixed.
- Blockers / questions: none.
- Requests for backend: any CSV the API makes needs the same formula guard.

## 2026-12-24 | P2.6-03 Security scan findings F1 and F2, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done (F1): made-up course, event and trainer addresses no longer write files on the server (`isrFlushToDisk: false`). The same setting stops saving resized images, so images are served as they are and the logo has a small copy, `public/academylogo-small.png`.
- Done (F2): when logout fails, the page stays as it is and says "You are still signed in". When the API is down, the header shows "My account" instead of "Login", and the course and enrollment pages hide their login links.
- Not done: F3 to F8 (all low). A double click on Log out can show the message by mistake; it goes with F8.
- Next step: F3 to F8, asked for by the user.
- Files touched: frontend/next.config.ts, frontend/public/academylogo-small.png, frontend/src/lib/auth/session.tsx, frontend/src/components/site/{AccountMenu,Logo}.tsx, frontend/src/features/{admin/components/{AdminShell.tsx,useLeaveGuard.ts},catalog/components/RegisterActions.tsx,enrollment/components/EnrollmentForm.tsx}, frontend/src/messages/{en,km}.json, frontend/e2e/logout.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (593), Playwright ✓ (46), builds with flags on and off ✓. On a production build, 60 made-up addresses wrote 0 files. Phone menu checked at 375 px. Advisor review: the 2 medium findings and 1 low fixed. Not checked with a screen reader.
- Blockers / questions: the new Khmer words need a native reader. Each made-up address still costs one page render, so Caddy should limit requests per visitor on staging. When the backend starts refreshing pages by tag, a restart can briefly show the version from the last build.
- Requests for backend: please confirm that `POST /api/auth/logout` answers 401 only when no session is left, and that it works with the refresh cookie alone.

## 2026-12-24 | P2.2-07 Member look, scroll to top and Home spacing, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done: members have a light gold account button with a star, "My membership" in its menu, and a membership card on the account pages; normal accounts keep the plain button and get "Become a member". Gold tokens are new and for members only, asked for by the user. The logo (on Home) and a refresh glide to the top. "Our programs" on Home has top spacing. The `claude-security` scan of payments and certificates ran on `6c24dea`: 8 findings (1 medium, 7 low), not fixed yet.
- Next step: fix F1 and F2 of the scan, asked for by the user.
- Files touched: frontend/src/components/site/{AccountMenu,Logo,ScrollToTop}.tsx, frontend/src/features/{account/components/{AccountShell,MemberCard}.tsx,membership/useMembership.ts,home/components/ExpertiseSection.tsx}, frontend/src/app/{globals.css,[locale]/layout.tsx}, frontend/src/messages/{en,km}.json, frontend/e2e/{logo,member-look}.spec.ts.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (593), Playwright ✓ (39), builds with flags on and off ✓. Checked at 375 and 1280 px. Not checked with a screen reader.
- Blockers / questions: the new Khmer words need a native reader. The real API's `GET /api/me/membership` is now called on every page for signed-in students.
- Requests for backend: none.

## 2026-12-23 23:30 | P2.5-02 Attendance and results for staff, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done: Trainer Management and the Administrator can mark attendance and enter results on `/admin/batches/[id]`, with the same sections as the trainer's page. They stay open after the batch is completed, as the contract allows. The rates below follow each save.
- Next step: the `claude-security` scan of payments and certificates (P2.6-03), agreed with the user.
- Files touched: frontend/src/features/admin/{batches/BatchDetailScreen.tsx,trainer-portal/**}, frontend/src/messages/en.json, frontend/e2e/phase2-flow.spec.ts, docs/{guides/trainer-management,progress,sitemap}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (593), Playwright ✓ (31), builds with flags on and off ✓. Checked at 375 and 1280 px. Advisor review: 3 findings, all fixed. Not checked with a screen reader.
- Blockers / questions: none.
- Requests for backend: none; the endpoints already allow both roles in the contract.

## 2026-12-23 23:00 | P2.6-01, P2.6-03, P2.6-07: tests, access review and guides, frontend part | in progress

- Branch: main (direct push, as agreed with the user).
- Done (P2.6-01): `e2e/phase2-flow.spec.ts` covers early bird, member price, Buy 1 Get 1, KHQR payment then refund, bank transfer then verification, and attendance to result to certificate to revoked. Group registration has its own test. All on sample data.
- Done (P2.6-03): `mocks/phase2/access.test.ts` checks every Phase 2 endpoint for every role and signed out, against the plan's permission table. A new endpoint fails the test until it is listed. Manual review: pages with a one-time token in the address no longer send it in Referer headers, and every page now refuses to be shown in a frame.
- Done (P2.6-07): draft guides for the Accountant, Trainer Management and trainers in `docs/guides/`, and a payments section in `docs/runbook.md`.
- Not done: the `claude-security` scan (needs the user's go-ahead). The sandbox E2E run. P2.6-02 is backend work. P2.6-04, 05, 06 and 08 need Finance, testers, live payment details and staging.
- Gap found: the plan lets Trainer Management and the Administrator mark attendance and enter results, and the API allows it, but only trainers have a screen for it.
- Next step: run the `claude-security` scan of payments and certificates.
- Files touched: frontend/e2e/phase2-flow.spec.ts, frontend/src/mocks/phase2/access.test.ts, frontend/next.config.ts, frontend/src/app/[locale]/(auth)/**, docs/{guides/**,runbook.md,progress.md}, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (593), E2E with flags on ✓ (29), production build with flags on ✓ and off ✓. No screen changed. The guides were checked against the screen labels and the contract, not by staff.
- Blockers / questions: should Trainer Management get a screen to mark attendance?
- Requests for backend: the API should send `X-Content-Type-Options: nosniff` on files, and apply the same role table as `access.test.ts`.

## 2026-12-23 22:40 | P2.5-07, P2.5-13, P2.5-15: issue many, status filter, audit log filters, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done: on `/admin/certificates`, "Issue all" lists everyone who is ready and issues after one approval (all or none, 100 at most). It marks anyone whose earlier certificate was revoked. The list has All, Valid and Revoked filters.
- Done: the audit log filters by user, object type and date. The filters are in the address, and the export follows them.
- Done after the advisor review: 7 findings fixed. If the answer to an issue request is lost, the page now says it could not confirm, and loads the lists again.
- Not done: picking some people out of the list. Issue those one by one.
- Next step: P2.6-01 (more E2E tests on sample data), then the frontend part of P2.6-03 and drafts for P2.6-07.
- Files touched: frontend/src/features/admin/{certificates,audit-log}/**, frontend/src/messages/en.json, frontend/e2e/{admin-certificates.spec,helpers}.ts, PLAN-PHASES-2-4.md, docs/progress.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (528), E2E with flags on ✓ (23), production build with flags on ✓ and off ✓. Browser: both screens at 375 and 1280 px, and "Issue all" by keyboard. No screen reader test.
- Blockers / questions: none.
- Requests for backend: allow only one valid certificate per enrollment in the database, so two issue requests at once cannot both succeed.

## 2026-12-23 22:20 | P2.5-10, P2.5-12, P2.5-14 and groups paying straight away (P2.4-06), frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done: groups of 2 to 19 pay straight away, without approval (D21, decided by the user; `docs/decisions/2026-12-23-D21-groups-pay-straight-away.md`). The server checks seats and people already enrolled, holds the seats for 30 minutes (48 hours after choosing bank transfer) and returns the pay link. 20 or more still ask for a quote, which an Admin can only decline.
- Done, with the certificates flag on: `/verify` checks a certificate by number or code, and `/verify/<token>` is what the QR code opens. `/account/certificates` lists a student's certificates with PDF, link and check page. Demo links: `/en/verify/demo-CERT-2026-00029` (valid) and `/en/verify/demo-CERT-2026-00031` (revoked).
- Done: `/admin/reports` has Certificates and Memberships views (Memberships for the Admin only).
- Done: people ready for a certificate now follow the real attendance marks and results of completed batches, next to the fixed samples.
- Done after two reviews: 14 findings fixed.
- Not done: discount codes at checkout (no contract field). The single enrollment mock does not refuse someone who already has a seat. If the answer to a group registration is lost, the pay link is only in the organizer's email.
- Next step: the open parts of P2.5-07 (issue many), P2.5-13 (status filter) and P2.5-15 (audit log filters), then P2.6.
- Files touched: frontend/src/features/{group-registration,certificates,account,admin/{groups,reports,certificates,memberships}}/**, frontend/src/app/{robots.ts,[locale]/**}, frontend/src/mocks/phase2/**, frontend/src/lib/auth/permissions.ts, frontend/src/messages/{en,km}.json, frontend/e2e/**, docs/**, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (528), E2E with flags on ✓ (21), production build with flags on ✓ and off ✓. Browser: the new pages at 375 and 1280 px, the revoked page in Khmer. No screen reader test.
- Blockers / questions: the new Khmer text needs a native reader. The rate limits for group registration need a business answer.
- Requests for backend (please settle these in the contract):
  - `POST /api/group-registrations`: an `Idempotency-Key`, as for refunds, so a retry returns the first answer. Limit by seats, not only by requests, and consider one unpaid group per organizer email and batch.
  - `already_enrolled` returns only emails that were sent, never whether a seat is pending or confirmed, and counts each email against the enrollment limit.
  - Late money for a group whose hold ended: the group stays `expired`. Say whether approving needs free seats for everyone (`course_full`) or only makes a refund due, as the mock does.
  - Any unmarked session that has ended blocks a certificate (`attendance_unmarked`), even above the minimum. The mock does this.

## 2026-12-23 11:45 | Admin menu opens and closes (T5.1), at the user's request | done

- Branch: main (direct push, as agreed with the user).
- Done: on desktop the admin side menu has a close button. When closed, pages use the full width and the top bar from the phone layout shows a button to open it again. The choice is kept in a small `admin_menu` cookie (a display preference, nothing else).
- Next step: P2.5-10, the public certificate verification page.
- Files touched: frontend/src/features/admin/{components/AdminShell,courses/CourseEditor}.tsx.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (500), E2E with flags on ✓ (18), production build with flags on ✓ and off ✓. Browser: open, close, reload and keyboard focus at 1280 px; phone menu at 375 px. No screen reader test.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-23 11:30 | P2.5-03 Attendance reports, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done, with the trainer portal flag on: `/admin/reports?view=attendance` shows the attendance rate overall and per batch, with date and category filters and a CSV. `/admin/batches/[id]` has "Attendance by student" with a CSV that also holds every session's mark. `/admin/students/[studentId]` has an Attendance column. The API works out every rate; the screens only show it.
- Not done: the backend side of P2.5-03. The Certificates page still uses its own fixed sample rates, so they do not follow the attendance marks.
- Next step: P2.5-10, the public certificate verification page.
- Files touched: frontend/src/features/admin/{reports,batches,students,trainer-portal}/**, frontend/src/mocks/{handlers.ts,phase2/{trainer,trainer.test,batches-store}.ts}, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (500), E2E with flags on ✓ (18), production build with flags on ✓ and off ✓. Browser: Reports and the batch page at 1280 and 375 px, student record at 1280 px, view switch by keyboard, CSV content. No screen reader test.
- Blockers / questions: none.
- Requests for backend: none new; the endpoints are already in the contract as drafts.

## 2026-12-23 11:20 | Admin layout fixes at the user's request (P2.1-05, P2.3) | done on mocks

- Branch: main.
- Done: the separate Batches list page and its menu item are removed. The Batches tab of `/admin/courses` now has the live batch status, held seats and filters for status, category, trainer and dates. A batch code opens `/admin/batches/[id]`, which keeps its permission and flag check; "Edit" opens the course. With the trainer portal flag off the tab links to the course editor as before.
- Done: on `/admin/payments` the verification queue lines up with the payments card and shows 3 payments with "Show more".
- Done: `/admin/payments/[id]` has a summary card and two even columns; empty rows and cards are hidden.
- Done: the Finance report keeps the From, To, Course and Group by filters. Category, Method and Type are removed because the tables already split by them; the API still accepts them.
- Not done: nothing known.
- Next step: Finance checks the promotion totals in the entry below, then P2.5.
- Files touched: frontend/src/features/admin/{nav.ts,nav.test.ts,components/AdminShell.tsx,courses/CoursesScreen.tsx,batches/**,payments/{PaymentsScreen,PaymentDetail}.tsx,finance/FinanceReportScreen.tsx}, frontend/src/app/admin/batches/page.tsx (removed), frontend/src/messages/en.json, docs/{sitemap,progress}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (497), E2E with flags on ✓ (18), production build with flags on ✓ and off ✓. Browser: Payments and the Batches tab at 1440 px, payment detail and the Batches tab at 1280 and 375 px, Finance report at 1280 px, "Show more" focus. No screen reader test.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-23 10:45 | P2.4-06, P2.4-08, P2.4-09 and P2.4-10, frontend | done on mocks

- Branch: main (direct push, as agreed with the user).
- Done, with the promotions and payments flags on:
  - `/enroll/group`: an organizer registers 2 to 19 people and sees the group price, or asks for a quote from 20. After an Admin approves, the organizer pays through the normal checkout and every seat confirms together. The mock sends no email, so its pay link is `/en/checkout/demo-GRP-2026-NNNNNN`.
  - Enrollment and checkout show the normal price, the discount used, the total, and why other discounts were not used. Buy 1 Get 1 lets the student pick the free course ("HR Buy 1 Get 1" is a sample to try).
  - Course cards and pages show promotion badges and the price breakdown.
- Done: sample payments now match the other pages. Nine confirmed seats (ENR-2026-000015 to 000023) had no payment, and older membership months were only on the Memberships page. Sample income is $1,061.50: courses $703.50, groups $181.00, memberships $177.00. A test keeps the pages in step. The saved demo data was reset once by this.
- Done at the user's request: `/admin/payments` lists course payments (single and group) and membership payments on two tabs, 10 per page, each with its own export. The tab switch is shared with Courses & batches (`ViewSwitch`).
- Done after the advisor review (in the mocks, with tests): an expired session is renewed instead of priced as a guest; changing a registration no longer undoes automatic changes; a cancelled group attendee is owed only their share; a promotion's limit is enforced; the last seat cannot be sold twice; an ended free-course offer is refused instead of dropped; confirming a seat that was cancelled by mistake clears its refund; a member who picks a free course sees the total they will pay.
- Not done: discount codes at checkout (the contract has no field). Sample groups that are already approved do not lower the public seat count. The mock never answers 429.
- Next step: Finance checks the table below, then P2.5.
- Files touched: frontend/src/features/{group-registration,checkout,enrollment,catalog,admin/payments}/**, frontend/src/app/[locale]/(public)/enroll/group/**, frontend/src/components/admin/DataTable.tsx (card spacing), frontend/src/mocks/**, frontend/src/lib/{features.ts,api/{client,phase2}.ts}, frontend/src/messages/{en,km}.json, frontend/e2e/group-registration.spec.ts, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (496), E2E with flags on ✓ (18), production build with flags on ✓ and off ✓. Browser: group form at 375 and 768 px, course page at 1280 px, Khmer group form at 768 px and Khmer enrollment at 375 px, submit and error focus by keyboard; Payments at 375 and 1280 px, with its page buttons. No screen reader test.
- Blockers / questions: the new Khmer text needs a native reader. Finance must sign these totals (P2.4-09), for a $40 course:

  | Case | Total |
  |---|---|
  | Member, 10% | $36.00 |
  | Early bird, 20% | $32.00 |
  | 50% off | $20.00 |
  | Group of 2 / 4 (5%) | $76.00 / $152.00 |
  | Group of 5 / 9 (10%) | $180.00 / $324.00 |
  | Group of 10 / 19 (15%) | $340.00 / $646.00 |
  | Group of 20 or more | by quote |
  | Member and early bird (highest wins) | $32.00 |
  | Member and 50% | $20.00 |
  | Group of 5 and early bird | $160.00 |
  | Stacking on: member and early bird | $28.80 |
  | Stacking on: member, 50% and early bird | $14.40 |
  | Stacking on: member in a group of 2 | $72.20 |
  | Buy 1 Get 1, guest or member | $40.00 |
  | Stacking on: Buy 1 Get 1, member | $36.00 |
  | Expired, used up or other course | $40.00 |

- Requests for backend (please settle these in the contract):
  - Public endpoints that read an optional session must answer 401 when the access token has expired but a refresh token is present. Otherwise a member pays the guest price.
  - When does a promotion use count, and when is it given back? The mock counts it when the order is made and gives it back when the order closes unpaid.
  - `free_course_unavailable` when the offer ended or ran out before the enrollment was sent.
  - `policyRefundCents` when one attendee of a paid group cancels (the mock uses an equal share), and nothing for a cancelled free seat.
  - An attendee who moved to another batch before the first batch was cancelled: the mock keeps the seat and refunds the others.
  - Does the member benefit apply in a group? The mock takes it off one seat when the organizer is a member.
  - Stacking order and rounding: the mock takes the largest discount first, each on the price that is left (D17).
  - Buy 1 Get 1 for groups: the mock does not offer it.
  - `totalCents` and `paymentStatus` of a free seat. The mock uses 0 for the total.
  - Which email links a group payment to an account: the mock uses the organizer's.
  - A `code` field on `POST /api/pricing/quote` and `POST /api/enrollments`, and a `code` discount source.

## 2026-12-23 09:55 | P2.1-05 to P2.1-08 and P2.3-08, frontend | done on mocks

- Branch: feat/P2.1-P2.3-remaining-frontend, squashed into main with the earlier unpushed Phase 2 work (admin screens, membership, checkout, member prices, My payments).
- Done, with the trainer portal flag on:
  - `/admin/batches`: batch list and detail, dates and capacity, trainers, sessions (one by one or generated), status changes with a reason, roster with CSV export, move and cancel.
  - Course pages and the enrollment form show live seats, deadline and batch state. My enrollments shows sessions, and the online link only when confirmed.
  - An Admin invites a trainer from `/admin/trainers`; the trainer sets a password at `/accept-invitation`. Demo link: `/en/accept-invitation?token=demo-TRN-2026-00002`.
- Done, with the payments flag on: bank transfer in the checkout, with a reference and optional proof. Only Finance can accept it. Finance decisions now also update the enrollment or membership.
- Done after the advisor review (all in the mocks, each with a test): a refund releases the seat or ends the membership; the member price follows the session, not the typed email; late KHQR money puts the whole order in review; cancelling asks Bakong first; a renewal in review keeps the grace period; a cancelled membership or batch cannot be approved; an unpaid seat is released only after a last Bakong check.
- To try late money: pay as `late@example.com`, then switch to bank transfer within 10 seconds.
- Not done: AI2703-201 has no public page, so it is listed without a link. Catalog filters and sort still use the static data. Group registrations hold no seats in the mock. Audit entries for automatic changes are missing.
- Next step: P2.4-06 group registration form, then P2.4-08 and P2.4-10. When group checkout is built, cancelling a batch must also close the group's pay link.
- Files touched: frontend/src/features/{admin/{batches,trainers,registrations,courses},auth,catalog,checkout,enrollment,account}/**, frontend/src/app/**, frontend/src/mocks/**, frontend/src/lib/api/{client,phase2}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/**, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (427), E2E with flags on ✓ (17), production build with flags on ✓ and off ✓. Browser: batch detail, course pages and the accept page at 375, 768 and 1280 px, Khmer at 375 px. No screen reader test.
- Blockers / questions: D22 (bank transfer details) is still open; the proposed defaults are built. The new Khmer text needs a native reader. Chrome has no Khmer date data, so dates formatted in the browser (My enrollments, checkout) show in English on Khmer pages.
- Requests for backend (please settle these in the contract):
  - Late money: ask Bakong before any KHQR attempt is expired (method change, code expiry, cancellation). If any attempt is in review, the whole order is in review. A rejection changes only that payment while another attempt is paid or in review.
  - Seats: a pending enrollment holds its seat until the final Bakong check closes the order, not only until `holdUntil`. Otherwise the last seat can be sold twice.
  - Memberships: keep `grace` while a renewal is in review. Say that cancelling moves a submitted transfer to `under_review`, and which code refuses its approval (the mock uses `invalid_status`).
  - Say what approving does when staff cancelled only that enrollment. The mock marks it paid with a refund due.
  - `POST /api/payments` allows a retry after `failed`, but a rejection cancels the enrollment. Remove "failed" there.
  - Keep `payToken` out of Caddy and application logs; it is in the URL of `/checkout/:payToken` and `GET /api/pay/:payToken`.
  - Warn Finance when one transfer reference is used twice, and include it in the payment search.
  - A full batch: `course_full` or a waitlist? The request has no waitlist field.
  - Missing in the contract: an "expired" invitation status; the field name for a bad proof (`proofKey` used); a closed-order code for proof uploads; `capacity_below_seats` and `sessions_outside_dates` on `PATCH /api/admin/courses/:id`; `paymentStatus` and `holdUntil` on `AdminRegistration`.

## 2026-12-23 09:21 | P2.3-10 Payment history UI | done on mocks

- Branch: feat/P2.3-10-my-payments (from feat/P2.2-09-member-prices; local, not pushed)
- Done, with the payments flag on: a "My payments" tab at `/account/payments` lists the student's course and membership payments, newest first, with status, refunded amount, payment number and reference. Invoice, receipt and credit note have download buttons, and an order that can still be paid has "Pay now". My membership links to it. The admin and Finance views already existed.
- Done: students and Finance use the same download code (`lib/api/documents.ts`). The mock `GET /api/me/payments` now returns every payment type and settles paid or expired codes first.
- Not done: the mock makes no PDFs, so every download says the PDF is still being prepared. A real download can be tested only when P2.3-09 exists. Sample membership payments from earlier months have no documents.
- Next step: advisor review of the payment, pricing and membership mocks before merging (AGENT.md), then P2.1-05 batch admin UI.
- Files touched: frontend/src/app/[locale]/(account)/account/payments/page.tsx, frontend/src/features/{account,admin/payments,membership}/**, frontend/src/lib/api/documents.ts, frontend/src/mocks/phase2/{my-payments,my-payments.test,memberships,memberships.test,checkout,checkout.test,index}.ts, frontend/src/messages/{en,km}.json, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (366), E2E with flags on ✓ (16), production build with flags on ✓ and off ✓. Browser: list at 375, 768 and 1280 px, Khmer at 375 px, empty, load error with retry, signed out, unpaid then paid, download message by keyboard. No screen reader test. No sample student has more than one page of payments, so the page links were not seen in a browser.
- Blockers / questions: the new Khmer text needs a native reader.
- Requests for backend: none new.

## 2026-12-23 10:00 | P2.2-09 Member price display | done on mocks

- Branch: feat/P2.2-09-member-prices (from feat/P2.3-05-khqr-checkout; local, not pushed)
- Done, with the membership flag on: the catalog, course and webinar pages and the enrollment summary show the API's `yourPriceCents`. When it is lower than the normal price, the normal price is crossed out and the discount is named ("Member price" or the promotion). Others see a "Member price $X" hint when the member price is lower than theirs. With the flag off, the pages show the fee as in Phase 1 and ask for no prices.
- Done: the percentage on `/membership` comes from `GET /api/membership/plan`, so it follows Settings. The mock course prices and the mock checkout use the same function.
- Not done: Buy 1 Get 1 has no badge on course pages (P2.4-08). Sorting and the fee filter use the normal fee. If prices fail to load, the normal fee stays on screen.
- Next step: advisor review of the pricing, payment and membership mocks before merging (AGENT.md), then P2.3-08 or P2.4-08.
- Files touched: frontend/src/features/{catalog,enrollment,membership}/**, frontend/src/app/[locale]/(public)/membership/page.tsx, frontend/src/lib/api/{client,phase2}.ts, frontend/src/mocks/{handlers,phase2/{course-prices,course-prices.test,checkout,index}}.ts, frontend/src/messages/{en,km}.json, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (364), E2E with flags on ✓ (16), production build with flags on ✓ and off ✓. Browser: guest at 1280 px, member at 375 px, list view also at 768 px, Khmer course page at 375 px. A 25% setting gave the same price on the course page, enrollment form and checkout. No screen reader test.
- Blockers / questions: the new Khmer text needs a native reader.
- Requests for backend: `GET /api/courses` and `GET /api/courses/:code` are public but must read the student session when there is one, to return `yourPriceCents`. It must equal the total that `POST /api/enrollments` stores.

## 2026-12-23 09:30 | P2.3-05 KHQR checkout | done on mocks

- Branch: feat/P2.3-05-khqr-checkout (from feat/P2.2-07-my-membership; local, not pushed)
- Done: one checkout at `/checkout/<payToken>` for students and guests: order summary with discounts and total, KHQR code with a countdown, a page that updates itself when the payment is verified, and screens for paid, being checked, code expired, link closed, link not found and Bakong unavailable. "Pay now" is on the enrollment confirmation, My enrollments, My membership and `/membership`. With the payments flag on, a paid course says "Pay to confirm your seat". With it off, enrollment is as in Phase 1 and the checkout is a 404.
- Done: `e2e/admin-lists.spec.ts` no longer counts the "nothing found" row as a registration. It failed when only one registration was pending. `e2e/admin-flow.spec.ts` no longer needs a sample registration to be on page 1.
- Done after review: sample membership payments now use the membership id as `reference`, as the contract says, and each belongs to a sample member. One had been given to SOK Malis, who was not a member.
- Not done: KHQR is the only method, so there is no method choice until bank transfer (P2.3-08). No invoice or receipt links (P2.3-09, P2.3-10).
- To try it: the mock pays 10 seconds after the QR code appears. Enroll as a guest with `mismatch@example.com` (being checked), `unpaid@example.com` (code expires after 1 minute), `bakongdown@example.com` (Bakong unavailable) or `pending@example.com` (already has an unpaid enrollment). The demo QR code cannot be scanned.
- Mock limits: Finance approving a payment does not confirm the enrollment or activate the membership. Admins can still confirm an unpaid enrollment by hand; the contract says `409 payment_required`.
- Next step: advisor review of the payment and membership mocks before merging (AGENT.md), then P2.3-08 or P2.4-01.
- Files touched: frontend/src/features/{checkout,account,enrollment,membership}/**, frontend/src/app/[locale]/(public)/checkout/**, frontend/src/app/robots.ts, frontend/src/mocks/{handlers,registrations-store,phase2/**}, frontend/src/lib/api/{client,phase2}.ts, frontend/src/messages/{en,km}.json, frontend/e2e/**, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (360), E2E with flags on ✓ (16), production build with flags on ✓ and off ✓ (off ran before the last route setting). Every checkout screen opened in a browser, each at one or two of 375, 768 and 1280 px; Khmer at 375 and 768 px. No screen reader test.
- Blockers / questions: the new Khmer text needs a native reader. `/admin/students` lists only people with an enrollment, so members who never enrolled (all 9 sample members, such as STU-2026-00034) are missing. Should it list everyone with a student ID?
- Requests for backend: match payments to the order, not to `reference`. A membership's join and all its renewals share one reference, so matching by reference makes a new renewal look already paid. Say whether joining membership issues a student ID, and whether `GET /api/admin/students` includes members with no enrollment; if so, `lastEnrolledAt` must allow null.

## 2026-12-23 09:00 | P2.2-07 My membership | done on mocks

- Branch: feat/P2.2-07-my-membership (from feat/P2.2-06-membership-page; local, not pushed)
- Done: a "My membership" tab in the student account at `/account/membership`: status, paid-until date, current and renewal price, Renew, Cancel with a confirmation, and membership payments. Members reach it from "Manage membership" on `/membership`. If the membership changed in another tab, the page says so and reloads the details. With the flag off, the tab is hidden and the page is a 404.
- Done: cancelling in the late-renewal days ends member prices at once, because the paid month is over; the confirmation says so.
- Not done: no Pay button, because `/checkout/<payToken>` does not exist (P2.3-05); a started renewal stays on "We are waiting for your payment". No invoice or receipt links (P2.3-09, P2.3-10). The mock `GET /api/me/payments` returns membership payments only.
- Next step: P2.3-05 KHQR checkout at `/checkout/[payToken]`, so joining and renewing can be paid. P2.2-09 member prices waits for the pricing engine (P2.4-01).
- Files touched: frontend/src/features/account/components/{MyMembership,AccountShell}.tsx, frontend/src/app/[locale]/(account)/account/membership/page.tsx, frontend/src/features/membership/{api.ts,components/PlanCard.tsx}, frontend/src/mocks/phase2/{memberships,memberships.test}.ts, frontend/src/messages/{en,km}.json, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (348). E2E ✓ (15, none covers this page) and flags-off production build ✓, both run before the last focus and button color fixes. States checked at 375 px, active also at 768 and 1280 px; renew and cancel by keyboard ✓. The confirmation text for the late-renewal days was not opened in a browser. No screen reader test.
- Blockers / questions: the new Khmer text needs a native reader. Advisor review of the membership mocks is due before merging (AGENT.md).
- Requests for backend: say what happens to a bank transfer that staff are still checking when the student cancels.

## 2026-12-23 08:30 | P2.2-06 Membership page | done on mocks

- Branch: feat/P2.2-06-membership-page (from feat/P2-admin-screens; local, not pushed)
- Done: with the membership flag on, `/membership` shows the current plan price and Join. Visitors get "Log in to join", students "Join now", and members their status (waiting for payment, active, renewal due, cancelled, ended). Staff see that they cannot join. No price set shows "Coming soon". Renewal, late renewal and refund texts follow the proposed D15 and D55 defaults. With the flag off, the page is the Phase 1 page. The student endpoints are mocked on the same data as the admin Memberships screen, so a join appears there.
- Not done: no Pay button, because `/checkout/<payToken>` does not exist (P2.3-05); a joined student stays on "Waiting for your payment". Renew and Cancel are P2.2-07. Benefits still say "Member price shown on every course page", which needs P2.2-09. Keep the flag off in production until these exist.
- Next step: P2.2-07 My membership at `/account/membership`, with a Manage link from this page.
- To see each state, sign in with password `password123` as nhem.dalin (active), ouk.rotha (renewal due), mao.vuthy (cancelled), pich.rathana (ended) or chan.sreymom (waiting) `@example.com`.
- Files touched: frontend/src/features/membership/**, frontend/src/app/[locale]/(public)/membership/page.tsx, frontend/src/mocks/phase2/{memberships,memberships.test,system}.ts, frontend/src/messages/{en,km}.json, docs/{sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (345), E2E ✓ (15, none covers this page), flags-off production build ✓. All states checked at 375 px, visitor, active and Join by keyboard at 1280 px. No screen reader test.
- Blockers / questions: the new Khmer text needs a native reader. Advisor review of the membership mocks is still due before merging (AGENT.md).
- Requests for backend: none new; the page uses the draft membership endpoints as written.

## 2026-12-22 16:00 | Phase 2 admin screens rebuilt to match the admin design | done on mocks

- Branch: feat/P2-admin-screens (local commit, not pushed, not merged to main; also holds the earlier uncommitted Users, Change password and login changes)
- Done, asked for by the user: Payments, Memberships, Promotions (discount codes), Certificates and Settings (General, Roles & access, Pricing & discounts, Notifications, Audit log) now follow the design artifact. Events has the month calendar and Inquiries the inbox layout, both on existing data. The sidebar has count badges, and Reconciliation, Finance report, Automatic promotions and Group registrations sit under their section. Also built, with no design of their own: those four pages and the trainer portal (batches, attendance, results).
- Kept over the design (earlier decisions): full pill buttons, solid red Cancel, one Administrator, official logo, Change password in the sidebar. Payment decisions and certificate revocation are final, so there is no Undo or Restore.
- Not done: student checkout, My payments, My membership, My certificates, the public certificate check page (so no "Public check page" button), batch admin UI (P2.1-05), group organizer form. Extending a membership and cancelling one in its grace period have an API draft but no button, because the design has none. Students, Reports, Registrations, Trainers, Users and Dashboard keep their Phase 1 layout where the design needs data that does not exist (attendance, guest or member type, waitlist).
- Mock limits: approving a membership payment does not activate the membership; the discount stacking switch, grace days and transfer hold hours are saved but not used by the pricing, membership and group mocks. "Public page" links lead to a 404 for events, webinars and trainers created in the mock, because public pages read fixed data. Email notifications are switches only.
- Next step: the user reviews the screens, then P2.3-05 KHQR checkout or P2.1-05 batch admin UI.
- Files touched: frontend/src/features/admin/**, frontend/src/app/admin/**, frontend/src/mocks/{session,handlers,phase2/**}, frontend/src/app/dev/mock-phase2, frontend/src/lib/{api/client,api/phase2,auth/session}, frontend/src/components/ui/switch.tsx, frontend/src/messages/en.json, docs/{api-contract,sitemap,progress}.md, PLAN-PHASES-2-4.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (341), E2E with flags on ✓ (15). With flags off, E2E ✓ (15) and production build ✓, both run before the last review fixes. Pages checked at 375, 768 and 1280 px. No screen reader test.
- Blockers / questions: discount codes are not among the four promotion types in P2.4; confirm they are in Phase 2 scope. `AdminPlaceholder.tsx` and `/admin/[section]` are unused now; may they be deleted?
- Requests for backend: review "Phase 2 admin design additions" in `docs/api-contract.md` (discount codes, membership reminder and resume, new payment, membership and settings fields). Return waiting counts for the sidebar in one call. Say what approving a short payment does to the invoice and the refundable amount. For Inquiries: replies, assignment and statuses In progress and Replied. For Events: draft, cancel, speaker, capacity and registrations.

## 2026-12-22 11:45 | Staff accounts: email + role, change password, 7-day sign-in, one Administrator | done on mocks

- Branch: main
- Done, asked for by the user: Users screen asks only for email and role; the API emails a set-password link. Staff accounts sign in with that email and password, never Google. When login is reached from `/admin` (`?next=/admin`), Google and Create an account are hidden and a staff note is shown. The Google failure message tells staff to use their assigned email/password.
- Done, asked for by the user: "Change password" in the admin sidebar opens a dialog (current password, new password, confirm) calling draft `POST /api/auth/change-password`; mock validates the current password and stores the new one. `superadmin@example.com` no longer signs in: D57 leaves one Administrator, `admin@example.com`, and the mock login no longer falls through to the student fixture for that email.
- Done, asked for by the user: login page shows a 7-day session note; mock refresh cookie lasts 7 days (`604800` s). Real cookie/session cap still needs backend enforcement.
- Next step: P2.1-05 batch admin UI, or P2.3-05 KHQR checkout, on mocks (the user chooses).
- Files touched: frontend/src/{app/dev/mock-staff/route,features/admin/{components/{AdminPage,AdminShell,ChangePasswordDialog},users/**},features/auth/{components/AuthForms,schema,schema.test},lib/api/client,mocks/{admin-users.test,handlers},messages/{en,km}}.ts(x), docs/{api-contract,progress}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (211). Browser check of add staff, wrong/valid password change and staff login at 1280/375 px ✓; existing E2E ✓ (15, before the last copy/mock tweaks).
- Blockers / questions: role dropdown still offers only Coordinator (plus Accountant with payments on); Trainer is invited separately (P2.1-08). Should Accountants also be invited by email? (D57 open item)
- Requests for backend: review the draft changes in `docs/api-contract.md`: `POST /api/admin/users` takes `{ email, role }` and emails a set-password link; new `POST /api/auth/change-password`; login/refresh cookie lifetime capped at 7 days; Google sign-in never opens a staff session. Drop `super_admin` and keep one `admin` account.

## 2026-12-22 11:00 | Admin Trainers: assigning a trainer saves at once; trainers for TAX and BUS | done on mocks

- Branch: main
- Done: a chosen trainer was lost when staff left the long course form without "Save changes", so the course stayed under "Needs a trainer". The card now has its own trainer list, and "Assign trainer" saves straight away. Trainer Management sees why a published course cannot be changed instead of a button (D4). Sample trainers added: Ms. PHAN Sreyleak (TRN-2026-00005, TAX) and Mr. NHEM Samnang (TRN-2026-00006, BUS), so every category has one. TAX and BUS sample courses stay unassigned.
- Done, small fixes: the course form asks before staff leave with unsaved changes (links, reload, closing the tab). After Confirm in Registrations, focus now always reaches the result message (10 of 10 repeats; it used to fail about half the time).
- Done, header search: opening it or typing in it scrolled the page to the top, because `scroll-pt-28` on `html` counted the sticky header as hidden. The spacing now sits on content inside `main` (`globals.css`). The box slides open and closed, and the button animates on hover; both respect reduced motion. New test: `frontend/e2e/header-search.spec.ts`.
- Done, hover motion: every button on the site and in the admin portal grows slightly on hover, its leading icon tilts and a trailing arrow moves forward. One rule at the end of `globals.css`; use the `hover-motion` class for a button that is not a pill or the shared Button. Off for reduced motion, touch, disabled buttons, menus and table names.
- Done, event date tile: the date is centered in the tile (`EventDateBlock.tsx`).
- Done, button colors (asked for by the user): every Cancel button is solid red (`variant="cancel"` in `ui/button.tsx`), and "Apply Now" on Home is dark.
- Not done: the browser Back button does not ask; Next keeps the form, so Forward brings the edits back. The trainer and event forms have no warning. The enroll page still says no payment is taken online: the KHQR checkout (P2.3-05) is not built.
- Next step: P2.1-05 batch admin UI, or P2.3-05 KHQR checkout, on mocks (the user chooses).
- Files touched: frontend/src/features/{admin/trainers/TrainersScreen.tsx,admin/courses/CourseEditor.tsx,admin/registrations/RegistrationActions.tsx,trainers/data.ts}, frontend/src/messages/en.json, frontend/src/app/globals.css, frontend/src/components/{site/HeaderSearch,ui/pagination}.tsx, frontend/src/features/{catalog/components/Controls,account/components/AccountShell}.tsx, frontend/e2e/{admin-lists,header-search}.spec.ts, CLAUDE.md, PLAN.md, docs/{content-needed,progress}.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (208), E2E ✓ (15, Chromium), failed save and 375 px layout ✓.
- Blockers / questions: none.
- Requests for backend: `PATCH /api/admin/courses/:id` should refuse a `trainerId` that does not exist. The mock checks only its format.

## 2026-12-22 10:22 | D57 Staff roles: one Administrator, Trainer Management, Accountant | done on the frontend, backend pending

- Branch: main
- Done: Super Admin merged into Administrator (`admin`), one account only. Coordinator is shown as Trainer Management and Finance as Accountant; role codes in code and API are unchanged. The Administrator creates and deletes every other staff account and gets Settings and Audit log. Sample data has one Administrator; `superadmin@example.com` is gone and HENG Vibol is now Trainer Management. Contract, sitemap and both plans updated. Advisor review: 7 findings, all applied.
- Not done: the names in the plans' tables stay Coordinator, Finance and Admin. The dev-only store behind the mock API does not enforce one Administrator itself; the mock API does.
- Next step: P2.1-05 batch admin UI on mocks.
- Files touched: CLAUDE.md, PLAN.md, PLAN-PHASES-2-4.md, docs/{api-contract,sitemap,progress}.md, docs/decisions/2026-12-22-D57-staff-roles.md, frontend/e2e/admin-flow.spec.ts, frontend/src/{lib/{features,auth/permissions,api/client},mocks/{staff,admin-users.test},features/admin/{nav.test,users/**,components/AdminShell}}, frontend/src/messages/en.json.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (208), role checks in Chromium with flags on ✓ (4/4, includes 375 px), E2E with flags off ✗ (10/11). The failure is intermittent (4 of 8 repeats) and outside this change: after Confirm in Registrations, keyboard focus does not always reach the result message (`RegistrationActions.tsx`, one `requestAnimationFrame` can run before React draws the message).
- Blockers / questions: should Accountants be invited by email, so the Administrator never knows their password? Needed before payments go live.
- Requests for backend: drop `super_admin`. Allow exactly one `admin` row with a database constraint, from Phase 1. Add a server command that creates the Administrator and hands the account to another person, ends the old sessions and writes the audit log; name it in `docs/runbook.md`.

## 2026-12-22 10:02 | P2.0 Phase 2 preparation (P2.0-11, frontend parts of P2.0-06 and P2.0-08) | done on the frontend, backend pending

- Branch: main
- Done, P2.0-11: `CLAUDE.md`, `AGENT.md`, `README.md` and the agent definitions describe Phase 2 scope. Six flags in `frontend/src/lib/features.ts` (`NEXT_PUBLIC_FEATURE_*`, off by default, read at build time).
- Done, P2.0-08 frontend: one permission map in `frontend/src/lib/auth/permissions.ts`, with the staff rows of both permission tables as tests; menus and route guards for Trainer, Finance and Super Admin; placeholder pages; the Users screen offers only the roles the signed-in person may assign or remove; mock API checks deny the new roles by default (they used to block only students).
- Done, P2.0-06 draft: Phase 2 endpoints added to `docs/api-contract.md`, reviewed by the advisor (21 findings, all applied).
- Done, decisions: D54 (Bakong KHQR, confirms itself) and D56 (start on mocks before Phase 1 sign-off). Plan numbers D13 and D14 were already used, so they became D54 and D55. P2.0-03 now follows self-hosted PostgreSQL (D14).
- P2.0-01 entry gate: Phase 1 sign-off ✗, production PostgreSQL ✗, payment sandbox ✗, business answers ✗ (only part of D54), Phase 1 known issues triaged ✗.
- Not done: P2.0-03, 04, 05, 07, 09 and 10 are backend work. P2.0-02 needs the business side. The four public and account rows of the Phase 1 permissions table are not in `permissions.test.ts`. The Phase 2 sections show "Coming soon".
- Next step: P2.1-05 batch admin UI on mocks, from the "Phase 2 batches and sessions endpoints" in the contract. Turn on `NEXT_PUBLIC_FEATURE_TRAINER_PORTAL` in `frontend/.env.local` for P2.1-08 and P2.1-09.
- Files touched: CLAUDE.md, AGENT.md, README.md, PLAN-PHASES-2-4.md, .env.example, .claude/agents/{advisor,coder}.md, docs/{api-contract,sitemap,progress}.md, docs/decisions/**, frontend/src/lib/{features,auth/permissions,api/client}.ts, frontend/src/features/admin/{nav,users/**,components/AdminShell}, frontend/src/app/admin/[section]/page.tsx, frontend/src/mocks/{handlers,staff,admin-users.test}.ts, frontend/src/app/dev/mock-staff/route.ts, frontend/src/messages/en.json.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (216), production build ✓ (flags off), E2E ✓ (9 existing, flags off). Browser check of menu, blocked page and 375 px layout ✓ (all five staff roles with flags on, Admin and Coordinator with flags off; Chromium only).
- Blockers / questions: for the business side: does `late` count as attended (the draft says yes)? Should free courses confirm automatically? Should a small partial refund cancel the enrollment (the draft says yes)? Is a 30-minute hold too short for guests who pay from an emailed link? The Phase 2 acceptance gate needs bank transfer, but D54 leaves it open. The plan lets Coordinators edit batches, while D4 limits them to drafts: the draft allows dates, seats, venue and trainers after publishing, not content, price or publishing.
- Requests for backend: review the Phase 2 drafts in `docs/api-contract.md`, starting with "Phase 2 changes to Phase 1 endpoints". Do P2.0-03 (backups, point-in-time recovery, timed restore), P2.0-04 (Redis and BullMQ), P2.0-05 (check Bakong's sandbox, whether it sends signed callbacks, its status check, refunds and fees), P2.0-07 (schema), P2.0-09 (money utility) and P2.0-10 (mark Phase 1 enrollments `grandfathered` or `not_required`). Every `/api/admin/*` endpoint must deny roles that its Auth line does not name.

## 2026-12-22 09:20 | T5.13 Quality pass + Phase 1 frontend audit | done (frontend on mocks)

- Branch: main
- Done, asked for by the user: Quick actions removed from the dashboard. Registrations aligned with its design board: New this week card, start date under the course code, Fee and Seat columns, one-row toolbar (date range behind a "Dates" button), Confirm and Cancel in the side panel. Row hover is a light tint with the reference in red, used by every admin table.
- Done, bugs found by the audit: open redirect after login (`?next=/%09/evil.example`); log out did nothing after the access token expired; new students with no saved profile saw a load error; staff could use the student account pages and enroll; `/km` Home showed raw message keys; "Online learning" in the menu did not filter; the course page's login link lost the chosen course; an unknown `?course=` code, waitlist enrollments and rate limits had no message of their own; closed courses offered a waitlist; the mobile menu stayed open after a language change; a 500 from `/auth/me` was shown as signed out. Added the Home membership link (T2.4), an error page for every public route, canonical and `og:url`, and a test that keeps `km.json` in step with `en.json`.
- Done, quality pass: axe on 24 public, 16 admin and the student pages at 1280 and 375 px. Fixed contrast, the opening-hours list, heading order on Courses, link names and the admin stat cards on phones. `--primary` is now `#d13a35` (4.81:1 under white text; `--brand` #e93d36 is 4.05:1). Chromium, WebKit and Firefox: no overflow and no browser-specific errors. Lighthouse on a production build (Home, Courses, course detail): performance 99 to 100, accessibility 100, best practices 96, SEO 100.
- Done, buttons (asked for by the user): every admin button is a full pill, and "Assign trainer" is the dark primary style.
- Done, admin findings from the audit and the advisor's review: search, page and page size of every admin list now live in the URL (a second dashboard search used to show the first one's results). Course, trainer and event forms open clean on every visit (Next keeps visited pages mounted, so "Add" reopened with the last record). The course editor lists the real trainers. A course code search links to that batch. Saving a trainer waits for the photo upload. After Confirm the side panel no longer jumps to the next person, and a change that fails after staff have moved on names its reference. An outage during token refresh is no longer treated as signed out. Detail pages have "Try again", failed lists show dashes, and the "Sample data" badge shows only in mock mode.
- Not done: table sort order is not in the URL. The red active menu text stays below AA (D13). Best practices is 96 because the browser logs the 401 from `/api/auth/me` for signed-out visitors. Khmer text needs a native speaker. No screen reader pass, no real phones.
- Next step: T5.14 when the VPS and secrets exist; T2.10, T3.8 and T4.10 when the backend endpoints are ready.
- Files touched: frontend/src/{app,components,features,lib,messages,mocks}/**, frontend/e2e/{guest-enrollment,admin-lists}.spec.ts, docs/api-contract.md, PLAN.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (163), E2E ✓ (9), production build ✓.
- Blockers / questions: D1 to D12 have no decision files, so they are still proposed defaults. Two sample batches (AI2601-101, AI2602-101) are past their dates but still look open, because the API, not the page, closes a batch at its deadline.
- Requests for backend: review the new drafts in `docs/api-contract.md`: `GET /api/courses` (full catalog), `GET /api/courses/:code`, `GET /api/events/:slug`, `GET /api/trainers/:id`, `POST /api/inquiries`. Return `status: "closed"` once the deadline has passed, `403` on `/api/me/*` and `POST /api/enrollments` for staff, `401` from refresh only when the session is really over, check `next` again in `/api/auth/google`, confirm that `PATCH /api/me/profile` creates a missing profile, and let logout work with only the refresh cookie.

## 2026-12-22 08:50 | T5.1 Admin portal redesign from the design canvas | done (frontend on mocks)

- Branch: feat/T5.1-admin-redesign (from docs/T5.16-runbook-draft)
- Done: rebuilt the admin content area to match the admin boards; the sidebar was not changed. Search, Export CSV and Add now sit in the page header. Registrations, Students and Inquiries show the selected row in a side panel (under the table below 1360 px). Trainers is a card grid with a "Needs a trainer" list. Courses has Courses and Batches views (`?view=batches`): the course catalog groups batches by course, and "Open a new batch" (asked for by the user on 2026-12-22) saves a draft through the existing `POST /api/admin/courses`, with the dates of the latest batch moved to the new start day. Reports has period presets and a registrations bar chart, with the numbers under "Show as table". Dashboard has a registration search, status pills and. Status pills now show counts.
- Not done: board items with no Phase 1 scope or API: Payments, Certificates, Settings, waitlist, resend email, amounts and revenue, trainer availability, PDF export. "Add registration" was removed because its button did nothing and the enroll page locks the signed-in staff member's own email.
- Next step: T5.13 quality pass (Safari, Firefox, Lighthouse).
- Files touched: frontend/src/app/globals.css, frontend/src/components/admin/{DataTable,button}.tsx, frontend/src/components/ui/status-badge.tsx, frontend/src/features/admin/**, frontend/src/messages/en.json.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (157), E2E ✓ (6, Chromium). 13 admin routes checked at 375, 768, 1280 and 1440 px: no page overflow, no console errors.
- Blockers / questions: status counts load every registration and inquiry, then filter in the browser. Fine on mocks; needs counts from the API once lists are large.
- Requests for backend: a course ID shared by the batches of one course (the catalog now matches them by title, category, level and part, so renaming one batch splits it off); return per-status counts with `GET /api/admin/registrations` and `GET /api/admin/inquiries`.

## 2026-12-21 10:10 | T5.13 quality pass + T5.16 runbook draft | in progress (frontend checks; deploy/UAT pending)

- Branch: docs/T5.16-runbook-draft (from fix/admin-portal-design)
- Done: drafted `docs/runbook.md` (server layout, env vars, first deploy, release update, restart/logs, nightly backup cron, restore drill + restore log, rollback, backend handoff notes, known issues, Phase 1 acceptance gate with UAT/sign-off unchecked). Ran a Chromium audit of 14 public routes at 375 and 1280 px: no horizontal overflow, every visible input/select/textarea and button/link has an accessible name, all images have alt text; admin routes already audited in the design pass. Confirmed the only console errors on public pages are expected `401` responses from `/api/auth/me` when signed out (plus a dev-only Next 16 "instant navigation" segment warning).
- Not done: Firefox and WebKit runs (only Chromium is installed locally), Lighthouse runs on Home, Catalog and Course detail, staging smoke/restore drill (T5.14), UAT (T5.15) and sign-off (T5.16). T5.13 and T5.16 stay unchecked in `PLAN.md`.
- Next step: install/run Firefox and WebKit Playwright projects and Lighthouse in CI or locally, then T5.14 staging deploy when VPS/secrets are available.
- Files touched: docs/runbook.md (new), docs/progress.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (152), E2E ✓ (6).
- Blockers / questions: no VPS, DNS or secrets yet for T5.14; backend endpoints still pending; cross-browser/Lighthouse tooling not available locally.

## 2026-12-21 09:30 | Admin portal design pass | done (frontend restyle)

- Branch: fix/admin-portal-design (from feat/T0.8-typed-client)
- Done: restyled the whole admin portal to match the 9 supplied design screens. Added admin design tokens in `globals.css` (warm `#f4f3f0` canvas, deep green-black `#19211c` sidebar, `#272624` ink, amber "Sample data" pill, subtle border) plus shared `AdminPage` primitives (`AdminPageHeader`, `AdminUserChip`, `AdminStatCard`, `FilterPill`, button/panel class constants). Rewrote `AdminShell` as a 240px text-wordmark sidebar ("ANN & ASSOCIATES / ACADEMY ADMIN") with plain text nav, active dark row, bottom "View public site" and "Log out", no global top header on desktop, mobile sheet menu. Restyled `DataTable` (flat white card, uppercase letter-spaced headers, subtle row dividers, rounded-xl search/export, pagination) and every screen: Dashboard (4 stat cards, latest registrations table, closing soon progress list, quick actions), Registrations, Courses & batches, Students, Trainers, Events, Inquiries, Reports, Users, plus detail/editor pages, dialogs, form controls and status pills. Added English admin strings for sample-data badge, role chip labels, stat hints and quick actions.
- Not done: out-of-scope design screens (Payments, Certificates, Settings) were not added; Users reuses Settings' visual language. No backend changes.
- Next step: T5.13 quality pass and T5.16 runbook draft.
- Files touched: frontend/src/app/globals.css, frontend/src/components/admin/DataTable.tsx, frontend/src/components/ui/status-badge.tsx, frontend/src/features/admin/**/*Screen.tsx, *Detail.tsx, *Editor.tsx, components/AdminShell.tsx, components/AdminPage.tsx (new), components/AdminPlaceholder.tsx, courses/CourseParts.tsx, users/*Dialog.tsx, reports/ReportCharts.tsx, frontend/src/features/auth/components/FormParts.tsx (optional `inputClassName` for admin fields), frontend/src/messages/en.json, PLAN.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (152), Playwright admin flow ✓ (3 tests); headless screenshots of 15 admin routes at 1280 and 375 px show zero horizontal page overflow and no console errors (one dev-only 500 on first dashboard load resolved on retry). `e2e/zz-shots.spec.ts` was temporary and removed.
- Blockers / questions: none.

## 2026-12-21 09:15 | T5.12 E2E tests | done (frontend on mocks; backend pending)

- Branch: feat/T0.8-typed-client
- Done: configured Playwright (`frontend/playwright.config.ts`) with a mock-enabled `next dev` webServer, chromium, one worker; added 6 E2E specs (guest catalog → enroll → confirmation, student register → verify → enroll with prefill, link guest enrollments, Coordinator draft + Admin publish, Coordinator blocked from Users and Publish, Admin registration search + CSV export) and `pnpm test:e2e`. Vitest excludes `e2e/**`.
- Not done: rerun against the real backend once T0.4/T5.2–T5.8 APIs land.
- Next step: rerun E2E against the backend when it is available.
- Files touched: frontend/playwright.config.ts, frontend/e2e/{helpers.ts,guest-enrollment.spec.ts,student-flow.spec.ts,admin-flow.spec.ts}, frontend/vitest.config.ts, frontend/package.json, frontend/pnpm-lock.yaml, PLAN.md.
- Checks: lint ✓, typecheck ✓, unit tests ✓ (152), E2E ✓ (6).
- Blockers / questions: none.

## 2026-12-21 09:50 | T0.8 Mocks and typed client | done (frontend; waits on backend/openapi.json to generate schema)

- Branch: feat/T0.8-typed-client (from feat/T1.3-base-components)
- Done: added `openapi-typescript` devDependency (approved by user; reason: generate `src/lib/api/schema.d.ts` from `backend/openapi.json`) and `pnpm api:types` script in `frontend/package.json`. MSW handlers cover the mocked endpoints (auth, account, enrollment, admin screens, public Home content). Thin typed `apiFetch` client wraps `/api` calls with cookies, one shared refresh on 401, and protected-path redirect; Home's featured course (`GET /api/courses?featured=true`) renders typed data from the MSW mock. Added a client test covering `getFeaturedCourses()` hitting `/api/courses?featured=true` and returning typed courses.
- Not done: `src/lib/api/schema.d.ts` is not generated yet because `backend/openapi.json` only arrives with T0.4; running `pnpm api:types` will fail until then. The client keeps its hand-written types until the spec exists. Verified `pnpm exec openapi-typescript` works against a temporary OpenAPI 3.1 file (generated `paths` output correctly).
- Next step: backend scaffolds NestJS and writes `backend/openapi.json`; run `cd frontend && pnpm api:types` and switch client types to `schema.d.ts` where useful.
- Files touched: frontend/package.json, frontend/pnpm-lock.yaml, frontend/src/lib/api/client.test.ts, PLAN.md.
- Checks: lint ✓, typecheck ✓, tests ✓ (152).
- Blockers / questions: none; dependency approved.
- Requests for backend: publish `backend/openapi.json` from Swagger (`GET /api/docs-json` or script) so `pnpm api:types` can run.

## 2026-12-21 09:40 | T1.3 Base components | done (frontend, not pushed)

- Branch: feat/T1.3-base-components (from feat/T0.9-ci)
- Done: shared primitives in `frontend/src/components/ui`: `Input`/`Textarea`/`Select` with shared control styling, `Checkbox`, `FormField` (label, hint, error, required; wires `id`, `aria-describedby`, `aria-invalid`, `aria-required` into the controls through context), `Card` (+ header/title/description/content/footer), `CategoryBadge` with the moved `CATEGORY_STYLE` (re-exported from `features/catalog/components/CourseParts.tsx` so existing imports keep working), `StatusBadge` with neutral/success/warning/danger/info tones, `Pagination` (numbered, ellipsis window, prev/next, `aria-current`, optional `renderLink` for next-intl Link), `Skeleton`, `EmptyState`, and `Toast`/`ToastProvider`/`useToast` (live region, max 3, auto-dismiss 5s or sticky, dismiss button, error uses `role="alert"`). Existing admin status badges now wrap the shared `StatusBadge` (course, registration, inquiry). All shown on `/dev/components` (dev-only, 404 in production, `noindex`).
- Not done: other feature forms still use their own local fields/selects; they can migrate to the shared primitives as they are touched. No app-level ToastProvider mounted in the public/admin layout yet.
- Next step: push the branch; migrate forms opportunistically or move to T5.13.
- Files touched: frontend/src/components/ui/{form-field,input,textarea,select,checkbox,card,category-badge,status-badge,pagination,skeleton,empty-state,toast}.tsx, frontend/src/features/dev/ComponentsShowcase.tsx, frontend/src/app/dev/components/page.tsx, frontend/src/features/catalog/components/CourseParts.tsx, frontend/src/features/admin/{registrations/RegistrationsScreen,inquiries/InquiriesScreen,courses/CourseParts}.tsx, PLAN.md.
- Checks: lint ✓, typecheck ✓, tests ✓ (151). Browser (headless Chrome, `next dev` port 3000): all sections render; every control has a label; error input has `aria-invalid="true"` and described-by the error text; hint and required wired; toast shows role=status and dismiss label; dialog opens and closes on Escape; pagination aria-current updates; no horizontal overflow at 1280 or 375 px; zero console errors.
- Blockers / questions: none.

## 2026-12-21 09:25 | T0.9 CI | done (frontend workflow; backend waits for scaffold)

- Branch: feat/T0.9-ci (from feat/T1.4-content-list)
- Done: `.github/workflows/ci.yml` runs on pull requests and pushes to `main` with pnpm 12.29.0 and Node 24: frontend install (`--frozen-lockfile`), lint, typecheck, unit tests (`pnpm test`) and build (`NEXT_PUBLIC_API_MOCKING=disabled`). A second backend job checks for `backend/package.json` and runs install/lint/test/build when the NestJS app lands. Concurrency cancels superseded runs.
- Not done: local `next build` was not re-run here due to the known Turbopack local-loopback EPERM issue in this environment; GitHub Actions will confirm the build. Backend steps stay skipped until T0.4.
- Next step: push the branch and confirm GitHub Actions shows green checks on the PR.
- Files touched: .github/workflows/ci.yml, PLAN.md.
- Checks: workflow YAML reviewed; local lint/typecheck/tests already pass on the branch.
- Blockers / questions: none.

## 2026-12-21 09:20 | T1.4 Content request list | done (docs sent to PO for review)

- Branch: feat/T1.4-content-list (from feat/T1.1-sitemap)
- Done: `docs/content-needed.md` ready to send to the supervisor: brand/contact details (logo, favicon, phone, email, address, map, socials), page copy and images (hero stats, hero/expertise/classroom photos, About mission/vision/partners/achievements, membership terms, contact map, footer legal name), courses/events/trainers (course list, FAQ approval, outline/admin PDFs for T3.5c, poster images, webinar schedule, events, trainer bios/photos), localization and policy (Khmer review, privacy policy/terms, email sender identity, marketing copy), plus content-driven decisions. Each row lists where it is used and the current placeholder. Marked status "sent / awaiting reply" in the doc; log actual send when the supervisor receives it.
- Not done: actually sending to the supervisor (outside this session) and replacing placeholders when answers arrive.
- Next step: send `docs/content-needed.md` to the supervisor and log the date in `docs/progress.md`.
- Files touched: docs/content-needed.md, PLAN.md.
- Checks: n/a (documentation); checked against placeholders in `site-config.ts`, `features/*/data.ts` and `messages/*.json`.
- Blockers / questions: T3.5c course outline PDFs are blocked until the Academy supplies the files; T1.4 answers decide how much placeholder copy stays at launch.

## 2026-12-21 09:15 | T1.1 Sitemap and route map | done (docs, awaiting BE review)

- Branch: feat/T1.1-sitemap (from feat/T0.7-dev-proxy)
- Done: `docs/sitemap.md` lists every Phase 1 page: public pages, auth, student account, admin portal (with role restrictions and D4 publish/archive rules), localized not-found, sitemap/robots, dev-only pages, plus the API each one calls and the T0.7 dev proxy / T5.14 Caddy note. Includes route query params for catalog, registrations, inquiries, reports and enroll.
- Not done: backend owner review (T1.1 done-when); API shapes referenced are draft in `docs/api-contract.md`.
- Next step: backend reviews `docs/sitemap.md`; frontend continues with T1.4 content list.
- Files touched: docs/sitemap.md, PLAN.md.
- Checks: n/a (documentation); cross-checked against `frontend/src/app/**/page.tsx` routes.
- Blockers / questions: none.

## 2026-12-21 09:10 | T0.7 Dev proxy | done (frontend, not pushed)

- Branch: feat/T0.7-dev-proxy (from feat/T2.4b-home-live-sections)
- Done: `frontend/next.config.ts` rewrites `/api/:path*` to `${API_PROXY_TARGET}/api/:path*` (default `http://localhost:3001`, trailing slash trimmed), so browser calls stay same-origin and auth cookies work in development. MSW still intercepts mocked endpoints in the browser before the proxy; unmocked calls reach the backend.
- Not done: Caddy production route for `/api/*` (T5.14).
- Next step: backend runs on port 3001 and frontend calls `/api/health` through the proxy.
- Files touched: frontend/next.config.ts, PLAN.md.
- Checks: lint not run (config only); `curl http://localhost:3000/api/health` against a temporary server on port 3001 returned `200 {"ok":true,"path":"/api/health"}` through the running Next dev server.
- Blockers / questions: none.

## 2026-12-21 09:05 | T2.4b Home live sections | done (frontend, mocks, not pushed)

- Branch: feat/T2.4b-home-live-sections (from feat/T5.11-admin-dashboard)
- Done: Home now shows three API-driven pieces with loading, empty and error-with-retry states: the hero featured course card (`GET /api/courses?featured=true`), an "Upcoming events" strip with the next 3 upcoming events from `GET /api/events` (soonest first, date block, category/type badge, summary, time/venue, link to detail, "All events"), and a dark "Trainer highlights" band with up to 4 trainers from `GET /api/trainers` (initials avatar, category badge, name, headline, role, profile link, "All trainers"). English and Khmer strings added; km is a draft. No new dependencies.
- Mocks: MSW handlers for `GET /api/events`, `GET /api/trainers` and `GET /api/courses` read the shared dev mock stores (`/dev/mock-events`, `/dev/mock-trainers`, `/dev/mock-courses`), so admin edits appear on Home; `featured=true` returns `AI2602-101` when published, else the earliest published course.
- Not done: real backend; public `/events`, `/trainers` and `/courses` pages still read static fixtures until T2.10/T3.8. The public list endpoints are drafted in `docs/api-contract.md` for backend review.
- Next step: push the branch; then backend implements the drafted public content endpoints (or T2.10/T3.8 integration).
- Files touched: frontend/src/features/home/components/{FeaturedCourseCard,UpcomingEventsSection,TrainerHighlightsSection,HeroSection}.tsx, frontend/src/features/home/data.ts, frontend/src/app/[locale]/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, docs/api-contract.md, PLAN.md.
- Checks: lint ✓, typecheck ✓, tests ✓ (151). Browser (headless Chrome against `next dev` port 3000, mock mode): featured card links to `/en/courses/AI2602-101`; two upcoming events listed (AI seminar, Tax breakfast talk), past HR roundtable excluded; trainers show Dr. KEO Dara and profile links; no horizontal overflow at 1280 or 375 px.
- Blockers / questions: none.
- Requests for backend: implement `GET /api/events`, `GET /api/trainers` and `GET /api/courses?featured=true` as drafted in `docs/api-contract.md` (events upcoming-first then past, trainers public fields with `photoUrl`, featured course list).

## 2026-12-21 08:45 | T5.11 Admin dashboard | done (frontend, mocks, not pushed)

- Branch: feat/T5.11-admin-dashboard (from feat/T5.10-basic-reports)
- Done: real `/admin` dashboard replacing the placeholder, for Admins and Coordinators. Backed by `GET /api/admin/dashboard` (drafted in `docs/api-contract.md`). Shows two count cards — Today and This month (Cambodia time) — each with total registrations, Confirmed / Pending / Cancelled breakdown and new students (`STU-` issued at first enrollment, D5); Latest registrations (5 most recent, newest first, with reference link to `/admin/registrations/[reference]`, status badge, student, course and enrolled time, plus "All registrations"); and Closing soon (up to 5 published courses/webinars whose deadline has not passed, soonest first, with code link to `/admin/courses/[id]`, category badge, close/start dates, seat fill-rate bar and confirmed/capacity count, plus "All courses"). Loading skeleton, error-with-retry, compact lists that fit at 375 and 1280 px. No new dependencies.
- Mocks: MSW handler computes the dashboard from the shared `/dev/mock-courses` and `/dev/mock-registrations` stores via `buildAdminDashboard` (`features/admin/dashboard/compute.ts`), so status or course changes reflect immediately. `today` is 0 with the current seed dates (latest registration is 18 Dec 2026).
- Also on this branch: the official Academy logo image (`public/academylogo.png`, commit `8533bae`) now replaces the text wordmark in the shared `Logo` component (site header, footer, member-home header) and in the admin sidebar.
- Not done: real backend endpoint; no Khmer strings for admin (English-only in Phase 1).
- Next step: backend implements `GET /api/admin/dashboard` as drafted in `docs/api-contract.md`; otherwise frontend can continue with T5.12 E2E tests or T5.13 quality pass.
- Files touched: frontend/src/features/admin/dashboard/{compute.ts,compute.test.ts,DashboardScreen.tsx}, frontend/src/app/admin/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md; logo: frontend/src/components/site/Logo.tsx, frontend/src/features/admin/components/AdminShell.tsx, frontend/public/academylogo.png.
- Checks: lint ✓, typecheck ✓, tests ✓ (151, 5 new in `compute.test.ts`). Browser (headless Chrome against `next dev` on port 3000, mock mode, Admin session): Today 0 and This month 12 (6 confirmed / 4 pending / 2 cancelled / 4 new students), 5 latest registrations with status badges and links to `ENR-2026-000014`, closing soon lists LAW2701-101 (3.8%, 1/26), AI2701-201, BUS2702-101 and counts; no horizontal overflow at 1280 or 375 px; signed out gets 401 and student session 403 on `/api/admin/dashboard`; zero console errors.
- Blockers / questions: none.
- Requests for backend: implement `GET /api/admin/dashboard` as drafted in `docs/api-contract.md` (today/thisMonth counts in Asia/Phnom_Penh, `newStudents` by earliest `STU-` enrollment, 5 latest registrations newest first, up to 5 published non-deleted offerings with deadline at or after now sorted by deadline, `confirmedSeats` over all confirmed registrations, `fillRate` 1 decimal).

## 2026-12-18 11:52 | T5.10 Basic reports | done (frontend, mocks, not pushed)

- Branch: feat/T5.10-basic-reports (from feat/T5.8b-admin-inquiries)
- Done: `/admin/reports` for Admins and Coordinators (PLAN permissions), backed by `GET /api/admin/reports` with URL-synced filters (`?from=&to=&category=&groupBy=day|month&q=`). Shows 4 summary KPI cards (total registrations with confirmed/pending/cancelled breakdown, confirmed registrations, new students with `STU-` issued in range, average fill rate), a paired SVG column chart + table + CSV export (`registrations-by-period.csv`) for registrations and new students by period in Cambodia time, a category-colored horizontal bar chart + table + CSV export (`registrations-by-category.csv`) for the 6 categories, and the offerings `DataTable` with visual fill-rate progress bars (`confirmedSeats / capacity`), course links to `/admin/registrations?course=...`, search, sort and CSV export (`course-fill-rates.csv`). Loading, empty and error-with-retry states. No new dependencies added.
- Mocks: `GET /api/admin/reports` computes live metrics from `/dev/mock-courses` and `/dev/mock-registrations` using `buildAdminReport` (`features/admin/reports/compute.ts`), so confirming/cancelling registrations or editing courses updates report numbers immediately.
- Not done: real backend. No Khmer strings for admin (English-only in Phase 1).
- Next step: backend implements `GET /api/admin/reports` as drafted in `docs/api-contract.md`; otherwise continue frontend with T5.11 Admin dashboard.
- Files touched: frontend/src/features/admin/reports/{compute.ts,compute.test.ts,ReportCharts.tsx,ReportsScreen.tsx}, frontend/src/app/admin/reports/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md.
- Checks: lint ✓, typecheck ✓, tests ✓ (146, 4 new in `compute.test.ts`). Browser (headless Chrome against `next dev` on port 3000, mock mode): 10/10 checks passed — signed-out redirect + 401; student blocked + 403; Coordinator sees KPIs, period SVG chart, category bars and offerings DataTable; all 3 CSV exports download with expected rows; category=AI, groupBy=day and date range filters update URL and numbers; Clear filters resets; confirming `ENR-2026-000014` live-updates confirmed count and fill rate (store restored afterwards); no horizontal overflow at 1280 or 375 px; zero unexpected console errors.
- Blockers / questions: none.
- Requests for backend: implement `GET /api/admin/reports` as drafted in `docs/api-contract.md` (Cambodia calendar time buckets for `day`/`month`, `newStudents` counted by earliest `STU-` enrollment date per D5, and offering `confirmedSeats`/`fillRate` reflecting total confirmed seats against capacity even when `from`/`to` is filtered).

## 2026-12-18 11:45 | T5.8b Admin inquiries | done (frontend, mocks, not pushed)

- Branch: feat/T5.8b-admin-inquiries (from feat/T3.6b-site-search)
- Done: `/admin/inquiries` inbox lists contact form messages (sender name + email, topic, message preview, received date in Cambodia time, Open/Closed status badge, Open) in the shared DataTable with search (name, email, ID, message), sort and CSV export (`inquiries.csv`: ID, name, email, phone, topic, language, message, received, status, closed). Status and topic filters plus search live in the URL (`?status=&topic=&q=`) via `setQuery` (`history.replaceState`). `/admin/inquiries/[id]` shows sender details (ID, email mailto link, phone tel link or "Not given", topic, preferred language, closed timestamp), full message with preserved line breaks, `Close inquiry` / `Reopen inquiry` status action (focus moves to the confirmation notice), and a `Reply by email` mailto link. Loading, empty (filtered vs unfiltered), not-found and error-with-retry states. Admins and Coordinators have the same rights (PLAN permissions).
- Mocks: dev-only shared store `/dev/mock-inquiries` seeded with 6 fake inquiries (`INQ-2026-00001` to `00006` across all 5 topics, open and closed, `@example.com` emails and `012-000-xxx` phones). MSW handles `GET /api/admin/inquiries`, `GET/PATCH /api/admin/inquiries/:id` (400 `statusInvalid`, 404 `inquiry_not_found`, 409 `invalid_status`), and `POST /api/inquiries` now appends new submissions to the mock store so contact form messages appear in the inbox immediately.
- Not done: real backend. No Khmer strings for admin (English-only in Phase 1).
- Next step: backend implements the T5.8b draft endpoints in `docs/api-contract.md`; otherwise continue frontend with T5.10 Basic reports or T5.11 Admin dashboard.
- Files touched: frontend/src/features/admin/inquiries/{rules.ts,rules.test.ts,InquiriesScreen.tsx,InquiryDetail.tsx}, frontend/src/app/admin/inquiries/{page.tsx,[id]/page.tsx}, frontend/src/app/dev/mock-inquiries/route.ts, frontend/src/mocks/{admin-inquiries.ts,handlers.ts}, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md.
- Checks: lint ✓, typecheck ✓, tests ✓ (142, 5 new for inquiry rules). Browser (headless Chrome against `next dev` on port 3100, mock mode): 18/18 checks passed — guest redirect + 401; student blocked + 403; Coordinator sees 6 rows, filters by status/topic in URL, clears filters, searches message keyword, exports filtered CSV; detail view shows mailto link, closes and reloads with persisted Closed state, reopens; 409/400/404 API checks + unknown ID card; no horizontal overflow at 375 or 1280 px; public `/en/contact#inquiry` submission arrives in inbox; zero unexpected console errors. Note: `next build` hit pre-existing Turbopack local-loopback `EPERM` in this environment.
- Blockers / questions: none.
- Requests for backend: implement the T5.8b inquiry endpoints as drafted in `docs/api-contract.md` (`GET /api/admin/inquiries` with optional `status` and `topic` filters newest first, `GET/PATCH /api/admin/inquiries/:id` updating `closedAt` and writing to AuditLog), and ensure `POST /api/inquiries` stores `locale` and creates inquiries with `status: "open"`.

## 2026-12-18 11:15 | T3.6b Site search + UI fixes (requested by Saifudine) | done (frontend, mocks)

- Branch: feat/T3.6b-site-search (from feat/T5.8a-admin-events)
- Done: header search goes to the new `/search?q=` page: courses, events, trainers and pages in groups, every query word must start a word of the text (Khmer may match anywhere), loading, empty, no-query and error states, `noindex`. Catalog `?q=` uses the same matcher (`features/search/match.ts`) over more course fields (summary, venue, level, format, duration). UI fixes: one custom chevron for every `<select>` with room on the right; form fields 16px on touch screens so iOS does not zoom on focus; iOS-only fix for date fields (fixed min width overflowed, blank when empty: now fit with a calendar icon); ScrollReveal hides blocks with paused Web Animations instead of classes and styles (fixes the hydration mismatch on Suspense-streamed results); catalog date range stacked (was cramped); department chips show names only in one row (scrolls sideways on phones); list view on phones is a compact row (about 240 px, was 490). Follow-up: the header search, search page, catalog search, sort and filter forms use `next/form` (client-side navigation, no full reload; sort and filters keep the scroll position). Forms are keyed on the URL so their fields follow it, and the header search box and the mobile filter sheet close on submit.
- Not done: real data for search (needs T3.8 and the events/trainers APIs). Khmer search strings need a native speaker review. Khmer words for format or level do not match (those fields are matched in English).
- Next step: test on a real iPhone (date fields, no zoom on focus), and check the "3 Issues" Next.js dev badge Saifudine saw on the phone.
- Files touched: frontend/src/app/globals.css, frontend/src/app/[locale]/(public)/search/{page.tsx,error.tsx}, frontend/src/features/search/{match.ts,match.test.ts,components/SearchResults.tsx}, frontend/src/components/site/{HeaderSearch.tsx,ScrollReveal.tsx}, frontend/src/features/catalog/{query.ts,components/Controls.tsx,components/CourseViews.tsx,components/FilterForm.tsx}, frontend/src/features/enrollment/components/EnrollmentForm.tsx, frontend/src/messages/{en,km}.json, PLAN.md.
- Checks: lint ✓, typecheck ✓, tests ✓ (137), build ✓. Browser (Chrome DevTools, 375 and 1280 px, touch emulation): "ai" gives 7 grouped results, Khmer query finds pages, empty state, header form posts to `/search`, no page overflow, no hydration warning, date fields 240 px wide, chips in one row at 1280, list rows 222–254 px at 375. iOS Safari not tested (emulation cannot reproduce it).
- Blockers / questions: none.
- Requests for backend: when the catalog API lands (T3.3), its text search should match each query word at a word start across title, code, summary, trainer, venue, level, format and duration, like `features/search/match.ts`, so the search page and catalog agree.

## 2026-12-18 13:00 | T5.8a Admin events | done (not pushed)

- Branch: feat/T5.8a-admin-events (from feat/T5.7-admin-students)
- Done: T5.8 split in `PLAN.md` into T5.8a events and T5.8b inquiries. `/admin/events` lists events (title + slug, category, type, starts in Cambodia time, Upcoming/Past, Open) in the shared DataTable with search (title, venue, slug), sort and CSV export. `/admin/events/new` and `/admin/events/[id]` share `EventEditor`: details (title, category, type, venue, summary), schedule (start, end in Cambodia time, end must be after start), description (paragraphs split by a blank line). Saved events show their slug read-only ("this link does not change"). Delete behind a confirm dialog (focus on Cancel, Escape returns focus to Delete) then back to the list with a notice. Admins and Coordinators have the same rights. Also: every dev mock store now rebuilds itself when its seed data changes (`mocks/store-seed.ts`), so seed edits show without a dev server restart.
- Mocks: dev-only store `/dev/mock-events` seeded from the 3 public event fixtures (`evt-2026-00001` to `00003` by date). MSW handles `GET/POST /api/admin/events` and `GET/PATCH/DELETE /api/admin/events/:id`: Zod validation with field keys, slug from title + Cambodia start year with `-2`, `-3` on a clash (`features/admin/events/slug.ts`), slug kept on edit, soft delete keeps the slug reserved, 404 `event_not_found`.
- Not done: real backend. Public `/events` pages still read the static fixtures (`features/events/data.ts`), so admin changes do not show on the site until T2.2/T2.10 wiring. Reloading an edit page that still has `?saved=created` shows the saved notice again (same as trainers).
- Next step: backend implements the T5.8a draft endpoints in `docs/api-contract.md` and has public `GET /api/events` read the same records. Otherwise continue with T5.8b Admin inquiries.
- Files touched: frontend/src/features/admin/events/{schema.ts,schema.test.ts,slug.ts,slug.test.ts,EventsScreen.tsx,EventEditor.tsx}, frontend/src/app/admin/events/{page.tsx,new/page.tsx,[id]/page.tsx}, frontend/src/app/dev/mock-events/route.ts, frontend/src/mocks/{admin-events.ts,handlers.ts}, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md. Screens and form schema written by a coder subagent, reviewed and browser-checked in the main session.
- Checks: lint ✓, typecheck ✓, tests ✓ (131). Browser (Chrome DevTools, mock mode, Coordinator): list shows 3 events newest first with Upcoming/Past; empty submit shows 7 field errors and focuses Title; end before start shows "The end must be after the start."; valid save creates `evt-2026-00004` with slug `tax-updates-2027-breakfast-talk-2027`, times stored as `+07:00`, description split into 2 paragraphs; rename keeps the slug; API 400 returns `titleRequired` and `endsBeforeStart`; unknown id 404; delete dialog focus on Cancel, Escape returns focus to Delete, confirm returns to the list with notice and the row gone; no page overflow at 375 px (list, new, edit); signed out 401, student 403 on list and DELETE.
- Blockers / questions: none.
- Requests for backend: implement the T5.8a event endpoints as drafted in `docs/api-contract.md` (slug made once on create and unique across deleted events too, soft delete, AuditLog on every change), and make public `GET /api/events` and `GET /api/events/:slug` read the same records without deleted ones.

## 2026-12-18 12:20 | Mock IDs and codes renumbered in sequence (requested by Saifudine) | done (not pushed)

- Branch: feat/T5.7-admin-students
- Done: all seed IDs now start at 1 and follow the order they would be issued. `STU-2026-00001` to `00006` by first enrollment (student@example.com is `STU-2026-00003`, also in the login mock and member home). Registration references `ENR-2026-000001` to `000014` by enrolled time; Malis's "My enrollments" rows are 000011, 000010, 000006, 000003; the enrollment form mock returns 000015 (the next number); the static member home webinar row is 000016. AI 2026 course codes start at batch 01: `AI2603-101` → `AI2601-101`, `AI2604-101` → `AI2602-101` (catalog, detail, home, trainers, messages, tests, contract). Extra admin courses are `crs-2026-00020`/`00021` after the 19 catalog ids. Sign-up copy example is `STU-2026-00001`. Two new tests check the STU- and ENR- seed order.
- Not done: older progress entries keep the old values (history). Batch numbers follow creation order, not start date (e.g. LAW2703-101 starts before LAW2702-301), which matches D1.
- Next step: restart the dev server so the in-memory mock stores reload the new seeds.
- Checks: lint ✓, typecheck ✓, tests ✓ (109). `/en/courses/AI2601-101` and `AI2602-101` 200, `AI2603-101` 404.

## 2026-12-18 12:00 | T5.7 Admin students | done (not pushed)

- Branch: feat/T5.7-admin-students (from feat/T5.6-admin-registrations)
- Done: `/admin/students` lists students (Student ID, name + email, organization, enrollment count, last enrolled, Open) in the shared DataTable with sort, search by `STU-`, name or email (kept in the URL as `?q=`) and CSV export (ID, name, email, phone, organization, position, first enrolled, last enrolled, enrollments). `/admin/students/[studentId]` shows contact and work details and the enrollment history (reference linking to the registration detail, course, enrolled, starts, status badge). Loading, empty, not found and error (with retry) states. Admins and Coordinators, read-only (PLAN permissions). Reused `setQuery`, `InfoCard`/`Info` and the status badge from T5.6 (now exported).
- Mocks: no new store. MSW builds students from the T5.6 registration store (`features/admin/students/rules.ts`: one row per `STU-`, contact details from the latest enrollment, `createdAt` = first enrollment; seed IDs STU-2026-00001 to 00006 in first-enrollment order, student@example.com is 00003), so confirming or cancelling a registration shows in the student history straight away. `GET /api/admin/students` and `GET /api/admin/students/:studentId` (404 `student_not_found`).
- Not done: real backend. No edit or merge of student records (not in the task). Students who registered an account but never enrolled have no `STU-` (D5) and do not appear.
- Next step: backend implements the T5.7 draft endpoints in `docs/api-contract.md`. Otherwise continue with T5.8 Admin events and inquiries.
- Files touched: frontend/src/features/admin/students/{rules.ts,rules.test.ts,StudentsScreen.tsx,StudentDetail.tsx}, frontend/src/app/admin/students/{page.tsx,[studentId]/page.tsx}, frontend/src/features/admin/registrations/{RegistrationsScreen.tsx,RegistrationDetail.tsx} (exports only), frontend/src/mocks/handlers.ts, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (107, 5 new). Browser (Chrome DevTools, mock mode, Coordinator): list shows 6 students; search `STU-2026-00003` and `rotha.pich@example` each find one row and write `q` to the URL; CSV has 9 columns and the right rows; SOK Malis detail shows 4 enrollments newest first with links; confirming ENR-2026-000098 through the API shows Confirmed in her history; unknown `STU-2026-99999` shows "Student not found" (API 404); no page overflow at 500 px (Chrome minimum) on list and detail; signed out 401, student session 403 on both endpoints.
- Blockers / questions: none.
- Requests for backend: implement the T5.7 student endpoints as drafted in `docs/api-contract.md` (`enrollmentCount` over all statuses, `createdAt` = when the `STU-` was issued, newest first).

## 2026-12-18 11:30 | T5.6 Admin registrations | done (not pushed)

- Branch: feat/T5.6-admin-registrations (from feat/T5.5-admin-trainers)
- Done: `/admin/registrations` lists registrations (reference, student name + email, course code + title, enrolled date, status badge, Open) in the shared DataTable with sort and CSV export (reference, student ID, name, email, phone, organization, position, course code/title, enrolled date, status). Filter card: course (from the admin course list), status, enrolled from/to (Cambodia calendar day), Clear filters. Filters and the search box (`ENR-`, name or email) live in the URL (`?course=&status=&from=&to=&q=`) via `history.replaceState`, so links can be shared and reloaded. `/admin/registrations/[reference]` shows student and course details with Confirm registration and Cancel registration (cancel asks in a dialog, focus on "Keep registration"; after a change the result notice takes focus). Admins and Coordinators have the same rights (PLAN permissions). DataTable gained optional `initialSearch` / `onSearchChange` props for URL search (other screens unchanged).
- Mocks: dev-only shared store `/dev/mock-registrations` seeded with 14 fake registrations for 6 fake students (student@example.com's 4 rows match the `/api/me/enrollments` mock). MSW handles `GET /api/admin/registrations` (filters as query params), `GET` and `PATCH /api/admin/registrations/:reference` (400 statusInvalid, 404 registration_not_found, 409 invalid_status). Restarting the dev server resets the store.
- Not done: real backend. New enrollments from the public form do not appear in the admin list in mock mode (the enrollment mock still returns a fixed reference). No capacity check when confirming in mock mode (contract has `409 course_full`). Public "My enrollments" still reads its own static mock, so admin status changes do not show there.
- Next step: backend implements the T5.6 draft endpoints in `docs/api-contract.md`. Otherwise continue with T5.7 Admin students.
- Files touched: frontend/src/features/admin/registrations/{rules.ts,rules.test.ts,RegistrationsScreen.tsx,RegistrationDetail.tsx}, frontend/src/app/admin/registrations/{page.tsx,[reference]/page.tsx}, frontend/src/app/dev/mock-registrations/route.ts, frontend/src/mocks/{admin-registrations.ts,handlers.ts}, frontend/src/components/admin/DataTable.tsx, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (102, 4 new). Browser (Chrome DevTools, mock mode, Coordinator): `?status=pending&q=rotha` loads with both applied (no rows, correct); status Pending gives 4 rows; course AI2604-101 gives 2; 15 to 17 Dec gives 5; Clear filters empties the URL and shows all; search finds by ENR reference and by email and writes `q` to the URL; detail of ENR-2026-000131 confirm moves focus to the notice; cancel dialog focuses Keep, Escape returns focus to Cancel registration, confirming cancels and focuses the notice; repeat PATCH 409, PATCH pending 400, unknown reference 404; status survives reload; student session gets 403 on list and PATCH, signed out 401; no page overflow at 500 px (Chrome minimum) and 1280.
- Blockers / questions: none.
- Requests for backend: implement the T5.6 registration endpoints as drafted in `docs/api-contract.md` (filters `course`, `status`, `from`, `to` in Cambodia time; confirm/cancel with `409 invalid_status` and `409 course_full`; AuditLog on every status change). Confirm that cancelling should free a seat and whether a status change should email the student (not in the T5.9 template list).

## 2026-12-18 10:45 | T5.5 Admin trainers | done (not pushed)

- Branch: feat/T5.5-admin-trainers (from main after T5.4)
- Done: `/admin/trainers` lists trainers (photo or initials, Trainer ID, name, category, role, Open) in the shared DataTable with search, sort and CSV export. `/admin/trainers/new` and `/admin/trainers/[id]` share `TrainerEditor`: profile (ID shown after save, name, main category, headline, role), photo (JPEG/PNG/WebP up to 2 MB checked in the browser, then presigned-style upload, preview, replace, remove) and about (expertise, bio, credentials one per line, max 10). Admins and Coordinators can create, edit and delete (PLAN permissions). Delete asks for confirmation; if the trainer still teaches courses the dialog lists the course codes and blocks the delete. TRN- IDs are generated on create and stay reserved after delete. Also fixed focus return for the T5.4 course confirm dialog and this delete dialog (they now return focus to the button that opened them).
- Mocks: dev-only stores `/dev/mock-trainers` (seeded from the 4 fake trainers) and `/dev/mock-uploads/[key]` (in-memory stand-in for R2/S3: PUT stores, GET serves with nosniff; JPEG/PNG/WebP up to 2 MB). MSW handles `GET/POST/PATCH/DELETE /api/admin/trainers` and `POST /api/admin/uploads/trainer-photo`. Restarting the dev server resets both.
- Not done: real backend and storage. The public `/trainers` pages and course trainer names still read the static fixtures (`features/trainers/data.ts`), so admin edits and photos do not show on the public site until T2.1/T3.8 wiring; the course form's trainer list is also still static. No Khmer strings for admin (English only in Phase 1).
- Next step: backend implements the T5.5 draft endpoints in `docs/api-contract.md`; then switch public trainers and the course form trainer select to the API. Otherwise continue with T5.6 Admin registrations.
- Files touched: frontend/src/features/admin/trainers/{schema.ts,schema.test.ts,TrainersScreen.tsx,TrainerEditor.tsx,TrainerAvatar.tsx}, frontend/src/app/admin/trainers/{page.tsx,new/page.tsx,[id]/page.tsx}, frontend/src/app/dev/{mock-trainers/route.ts,mock-uploads/[key]/route.ts}, frontend/src/mocks/{admin-trainers.ts,handlers.ts}, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, frontend/src/features/admin/courses/CourseEditor.tsx (dialog focus), docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (98, 7 new). Browser (Chrome DevTools, mock mode, Coordinator): GIF rejected with message; real PNG uploads, previews and is served back; new trainer saved as TRN-2026-00005 with photo and 2 credentials; deleting Dr. KEO Dara blocked with "still teaches AI2603-101, AI2604-101, AI2701-201, AI2702-101", confirm disabled, focus starts on Cancel; Escape returns focus to Delete trainer (also checked the course Archive dialog as Admin); deleting the new trainer returns to the list with "ID stays reserved" and the row is gone; no horizontal overflow at 1280.
- Blockers / questions: none.
- Requests for backend: implement the T5.5 trainer endpoints and the presigned photo upload as drafted in `docs/api-contract.md` (TRN- ID generator with unique constraint, soft delete keeping IDs reserved, `409 trainer_in_use` while a course uses the trainer, upload URL limited to JPEG/PNG/WebP up to 2 MB, every change written to AuditLog). Public `GET /api/trainers` should return `photoUrl` (already in the T2.1 proposal).

## 2026-12-18 10:05 | T5.4 Admin course and webinar forms | done (not pushed)

- Branch: feat/T5.4-admin-course-forms
- Started in opencode (code rules, Zod schemas, role permissions, their tests and the client functions); opencode hit its usage limit at 09:42, Claude Code finished the rest.
- Done: `/admin/courses` lists courses and webinars (code, title, category, delivery, start, status, Open) in the shared DataTable with search, sort and CSV export. `/admin/courses/new` and `/admin/courses/[id]` share `CourseEditor`: one form for course details, delivery (mode incl. Webinar `online_live`, trainer or "To be confirmed", venue, duration), schedule (start, end, deadline in Cambodia time, seats, fee USD) and audience/language/certificate. Live code preview calls `GET /api/admin/courses/code-preview` (debounced); a saved course shows its own code, published codes never change. New courses save as drafts. Status panel by role (D4): Admin sees Publish (draft), Archive (draft/published) and Delete, each behind a confirm dialog with focus on Cancel; Publish/Archive are disabled while the form has unsaved changes. Coordinators edit drafts only; published and archived courses are read-only for them with a lock note. Archived courses are read-only for everyone. Category, level and part are locked once published. Delete returns to the list with a "code stays reserved" message.
- Mocks: dev-only shared store `/dev/mock-courses` (seeded from the 19 catalog fixtures as published, plus one draft `TAX2704-101` and one archived `HR2601-101`) so a Coordinator draft can be published by an Admin in another window. MSW handlers enforce the D4 roles, generate codes with `nextCourseCode`, soft delete (codes stay reserved), `409 code_locked` and `409 invalid_status`. Restarting the dev server resets the store.
- Not done: real backend (T5.3). Public catalog still reads the static fixtures, so publishing in mock mode does not change the public site. No offerings/batches as separate records (one course = one offering, as in the catalog fixtures). No Khmer strings for admin (English-only in Phase 1).
- Next step: backend implements the T5.3 draft endpoints in `docs/api-contract.md`; then wire the public catalog to published courses (T3.8). Otherwise continue with T5.5 Admin trainers.
- Files touched: frontend/src/features/admin/courses/{code.ts,code.test.ts,schema.ts,schema.test.ts,permissions.ts,permissions.test.ts,CoursesScreen.tsx,CourseEditor.tsx,CourseParts.tsx}, frontend/src/app/admin/courses/{page.tsx,new/page.tsx,[id]/page.tsx}, frontend/src/app/dev/mock-courses/route.ts, frontend/src/mocks/{admin-courses.ts,handlers.ts}, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (91). Browser (Chrome DevTools, mock mode, separate Coordinator and Admin contexts): empty submit shows 10 field errors and focuses Title; preview AI2605-101 then AI2703-201 for intermediate 2027; Coordinator creates webinar draft (code AI2703-201), edits and saves it; Coordinator publish/archive/delete API 403, PATCH on a published course 403, published course read-only with lock note and no Save; Admin publishes the Coordinator draft (dialog focus on Cancel, notice focused, code unchanged, category locked); PATCH with category change 409 code_locked; archive makes it read-only; delete redirects to list with message, row gone, next preview AI2704-201 (deleted code reserved); no horizontal overflow at 500 px (Chrome minimum window, not 375) and 1280; no console errors beyond the expected 401/409. Bug found and fixed during the check: mock ids used list length + 1 and collided with seed id crs-2026-00022.
- Blockers / questions: none.
- Requests for backend: implement the T5.3 admin course endpoints as drafted in `docs/api-contract.md` (roles per D4, codes per D1 with a unique constraint and retry, soft delete keeps codes reserved, every change written to AuditLog). Confirm whether offerings (batches) should be separate records under a course in Phase 1; the frontend currently treats each course code as one offering.

## 2026-12-18 09:25 | T5.2 add delete staff account (requested by Saifudine) | done (not pushed)

- Branch: feat/T5.2-admin-users
- Done: Admin can delete another staff account from `/admin/users`. Added an Actions column to the staff table with a red Delete button per row (labelled `Delete {name}`); the signed-in Admin's own row shows "Your account" instead of a Delete button. Clicking Delete opens a Radix confirmation dialog (`DeleteUserDialog.tsx`) with the person's name and email, focus starts on Cancel, Escape/Cancel close without deleting and return focus to that row's Delete button. Confirming calls `DELETE /api/admin/users/:id`, shows a status message, removes the row, and moves focus to "Add staff account". Errors: 409 `cannot_delete_self`, 403 forbidden and generic failure show alerts inside the dialog. CSV export and search/sort stay on the four data columns (Actions is not exported or searchable). Added draft `DELETE /api/admin/users/:id` to `docs/api-contract.md` and `deleteStaffUser` to `lib/api/client.ts`; new strings under `Admin.users.delete` and `Admin.users.deleted`/`columns.actions` in `messages/en.json`.
- Mocks: the dev mock staff store now also records deleted emails (`deletedEmails`) and handles DELETE (`/dev/mock-staff?id=`), which makes deleted accounts unable to sign in again and revokes existing sessions (`/api/auth/me` returns 401 and `/api/auth/me` + `/api/admin/users` treat deleted staff as signed out). `DELETE /api/admin/users/:id` is Admin-only: 401 without session, 403 for Coordinators/students, 409 `cannot_delete_self` if the Admin targets their own id, 404 `user_not_found` for unknown ids. Deleting a created account works across tabs/private windows like creating does; restarting the dev server resets to the 4 seed fixtures.
- Not done: real backend T5.2 endpoints (T5.2 stays unchecked in `PLAN.md` as BOTH with "frontend done, backend pending"); no edit/role-change for existing staff; no Khmer strings for admin (English-only in Phase 1).
- Next step: backend implements the T5.2 draft endpoints (`GET`, `POST`, `DELETE`), or continue with T5.4 frontend course forms.
- Files touched: frontend/src/features/admin/users/{DeleteUserDialog.tsx,UsersScreen.tsx}, frontend/src/app/dev/mock-staff/route.ts, frontend/src/mocks/handlers.ts, frontend/src/lib/api/client.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (71), build ✓. Browser (headless Chrome, mock mode): 32/33 checks passed; the one "failure" was the pre-existing login-page hydration warning captured while logging in on the 375 run, admin-only pages logged no errors. Covered: 5 columns incl. Actions, 4 seed rows, own row shows "Your account" with no Delete button, labelled Delete buttons; CSV unchanged (no Actions column); create a disposable staff then confirm dialog details + focus on Cancel; Escape/Cancel keep the row and return focus to the row Delete button; 500/403/409 inline alerts; successful delete removes row, shows status message and focuses Add; self-delete API 409 and unknown id 404; created staff can sign in, then after Admin deletes them their `/api/auth/me` and `/api/admin/users` return 401, reloading `/admin` sends them to login just like a fresh login attempt; Coordinator DELETE API returns 403 and HENG Vibol is not deleted; 375 page has no horizontal overflow (table scrolls inside its card), delete dialog fits (343x287) with no overflow; no unexpected console errors on admin pages.
- Blockers / questions: none.
- Requests for backend: implement `DELETE /api/admin/users/:id` (Admin only; 200 empty body; delete account, revoke refresh tokens/sessions immediately; `409 {code: "cannot_delete_self"}` for own account; `404 {code: "user_not_found"}`; 401 signed out, 403 for students and Coordinators). Make sure `/api/auth/me`, login and other protected endpoints reject deleted staff (401). An email freed by delete can be reused on create (contract updated: unique across active accounts). Also implement the earlier T5.2 `GET/POST /api/admin/users` drafts below.

## 2026-12-18 09:12 | T5.2 fix: created staff logins work across tabs and reloads | done (not pushed)

- Branch: feat/T5.2-admin-users
- Problem reported by Saifudine: after creating a staff account, signing in with that email/password in a new private tab said "The email or password is not right" because mock staff accounts lived only in the page's MSW memory and reset on every page load/context.
- Done: added a dev-only shared mock staff store `frontend/src/app/dev/mock-staff/route.ts` (in-memory on the Next dev server, seeded from `frontend/src/mocks/staff.ts`, returns 404 in production or when mock mode is off). MSW `GET/POST /api/admin/users`, `POST /api/auth/login` and `GET /api/auth/me` now read/write that store, with passthrough handlers so MSW lets `/dev/mock-staff` reach the dev server. Created accounts now survive reloads and work in other tabs and private windows as long as the dev server is running; restarting the dev server resets to the 4 seed fixtures.
- Files touched: frontend/src/app/dev/mock-staff/route.ts, frontend/src/mocks/{staff.ts,handlers.ts}, docs/progress.md
- Checks: lint ✓, typecheck ✓, tests ✓ (71), build ✓. Browser (headless Chrome, mock mode, two separate browser contexts): create a Coordinator in Admin, reload keeps the account, brand-new private context logs in with that email/password and lands signed in, sees own name and Coordinator role, has 8 nav items and is blocked from `/admin/users` with API 403; wrong password still shows invalid credentials; a second Admin context sees the created account. 11/11 checks passed, no unexpected console errors.
- Next step: backend implements the T5.2 draft endpoints, or continue with T5.4 frontend course forms.
- Blockers / questions: none.
- Requests for backend: unchanged from the T5.2 entry below.

## 2026-12-18 09:02 | T5.2 Admin users API and page (frontend) | done (not pushed)

- Branch: feat/T5.2-admin-users (from feat/password-visibility)
- Done: real `/admin/users` screen replacing the placeholder. Loads staff accounts from `GET /api/admin/users` into the shared DataTable (name, email, role badge, created date; search, sort, pagination, loading skeleton, empty state, `staff-accounts.csv` export with translated roles and dates). "Add staff account" button is disabled until the list loads and opens a new accessible `components/ui/dialog.tsx` (Radix Dialog) with full name, email, role (Coordinator/Admin) and initial password with the existing show/hide eye button; client validation via `createStaffSchema`, server 400 field errors, 409 `email_taken` shown inline on email, 403 and generic alerts; successful create closes the dialog, returns focus to the Add button, shows a status message and prepends the account to the table. Load error card with Try again; 403 response shows the permission card with Back to dashboard; Coordinator still cannot open the page or see the nav item. Added draft endpoints `GET/POST /api/admin/users` to `docs/api-contract.md` for backend review. Added `AdminUser`, `getStaffUsers` and `createStaffUser` in `lib/api/client.ts`; admin strings under `Admin.users` in `messages/en.json` (admin is English-only in Phase 1).
- Mocks: fake staff fixtures `admin@example.com` (SOK Malis), `coordinator@example.com` (MEAS Sokha), `vibol.heng@example.com` and `sreymom.ly@example.com`, all password `password123`; created accounts are stored in memory for the browser session and reset on reload. Mock login now looks up staff accounts so session name/role match the list and newly created accounts can log in within the same session; `student@example.com` returns 409 on create. `GET/POST /api/admin/users` return 401 without a session, 403 for Coordinators/students, and POST validates with `createStaffSchema`.
- Not done: real backend T5.2 endpoints (T5.2 stays unchecked in `PLAN.md` as BOTH with "frontend done, backend pending"); no edit/deactivate/delete staff account actions (task scope is list + create/assign role); no Khmer strings for admin (English-only in Phase 1).
- Next step: T5.3 Admin courses API (backend) or T5.4 Admin course and webinar forms (frontend); backend implements the T5.2 draft endpoints.
- Files touched: frontend/src/components/ui/dialog.tsx, frontend/src/features/admin/users/{schema.ts,schema.test.ts,UserFormDialog.tsx,UsersScreen.tsx}, frontend/src/app/admin/users/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/en.json, docs/api-contract.md, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (71, 5 new for `createStaffSchema`), build ✓. Browser (headless Chrome, mock mode): guest redirect to login with `next`; Admin sees 4 staff accounts with role badges and dates, search/no-results/Export disabled, sort asc/desc/clear, CSV `staff-accounts.csv` with BOM/headers/4 rows; dialog opens with focus on name, empty/invalid validation errors, password show/hide toggle, 409 inline email error, successful create adds NEAK Bopha at top with status message and focus back on Add, Escape closes and resets the form, load error + Try again restores table, 403 shows permission card; Coordinator sees 8 nav items and no Users, `/admin/users` blocked, API GET/POST return 403; 375 table scrolls inside its card with no page overflow and dialog fits with no overflow; no console errors on admin pages (the only noise in the full run was the expected 409 mock response and the pre-existing login-page hydration warning; rechecked admin-only pages at 1280/375 with no console errors).
- Blockers / questions: none.
- Requests for backend: implement `GET /api/admin/users` (staff only, newest first, `{users: [{id, name, email, role, createdAt}]}`) and `POST /api/admin/users` (`{name, email, role, password}` -> 201 `{user}`; field error keys `nameRequired`, `nameTooLong`, `emailInvalid`, `roleInvalid`, `passwordTooShort`, `passwordTooLong`; `409 {code: "email_taken"}`). Enforce `admin` role server-side: 401 signed out, 403 for students and Coordinators on both endpoints. Also note the seeded staff fixtures use password `password123` and the new staff logins rely on backend returning `role` on `/api/auth/me`.

## 2026-12-18 08:44 | Show password toggle on auth forms (no task ID, requested by Saifudine) | done (not pushed)

- Branch: feat/password-visibility (from feat/T5.1-admin-shell)
- Done: eye toggle inside password inputs on login, sign-up (password and confirm password) and reset password. Fields start hidden, each toggle works independently, keeps the typed value, does not submit the form, and uses accessible "Show password" / "Hide password" labels (Khmer in km). Added reusable `PasswordField` and an `endAdornment` slot on `Field` in `features/auth/components/FormParts.tsx`; the button sits inside the input so the forgot-password link, labels and validation errors are unchanged.
- Files touched: frontend/src/features/auth/components/{AuthForms.tsx,FormParts.tsx}, frontend/src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (66), build ✓. Browser (headless Chrome, mock mode): login, register (both fields independent) and reset password toggle type password/text with value kept and labels switching; login still succeeds after toggling; km Khmer labels; 375 and 1280 no horizontal overflow. Console only had the pre-existing ScrollReveal hydration warning on auth pages (from the scroll-reveal script adding attributes to `AuthShell`'s aside before hydration), unrelated to this change.
- Next step: T5.2 Admin users API and page, or the next task chosen by Saifudine.
- Blockers / questions: none.

## 2026-12-18 08:35 | T5.1 Admin shell | done (not pushed)

- Branch: feat/T5.1-admin-shell (from main)
- Done: standalone English-only `/admin` root layout (own html/body with fonts, `NextIntlClientProvider`, `SessionProvider`, `noindex`) and `AdminShell` with a fixed dark sidebar on desktop and a Sheet drawer from below `lg`. Sidebar shows Dashboard, Registrations, Courses, Students, Trainers, Events, Inquiries, Reports and Users; Admins see all 9, Coordinators see 8 (Users hidden) and are blocked from `/admin/users` even by typing the URL; students see a staff-only card with account/home links; signed-out visitors go to `/en/login?next=%2Fadmin` via the proxy (the shell also shows a sign-in card if the session ends). Header shows the current section, user name/role and Log out; skip link, focus rings, mobile close button, active `aria-current`. Placeholder pages for all 9 sections (real screens come in T5.2–T5.11). Reusable `DataTable` (TanStack Table v9, `@tanstack/react-table@^9.3.1`, approved by Saifudine): column sort with `aria-sort`, global search, optional toolbar slot, pagination with page-size select, loading skeleton, empty and no-results states, and CSV export of all matching rows (not just the current page). `components/admin/csv.ts` escapes commas/quotes/newlines, guards spreadsheet formula cells, adds a UTF-8 BOM; `adminTable` in `components/admin/table.ts` holds the shared v9 features. Strings under `Admin` in `messages/en.json` only (admin is English-only in Phase 1). Mock login now gives `coordinator@example.com` the coordinator role (`admin@example.com` stays admin, other emails student; password `password123`).
- Tests: `features/admin/nav.test.ts` (5 tests: role visibility, staff check, active matching, path access) and `components/admin/csv.test.ts` (4 tests: escaping, formula guard, CRLF build).
- Not done: real admin screens and API wiring (T5.2–T5.11); role checks in the shell are client-side only (the proxy checks cookie presence, so backend admin endpoints must enforce roles); no Khmer strings for admin (English-only in Phase 1).
- Next step: T5.2 Admin users API and page (or the next P1.5 task chosen by Saifudine).
- Files touched: frontend/package.json, frontend/pnpm-lock.yaml, frontend/src/app/admin/** (removed .gitkeep), frontend/src/components/admin/{DataTable.tsx,table.ts,csv.ts,csv.test.ts}, frontend/src/features/admin/{nav.ts,nav.test.ts,components/AdminShell.tsx,components/AdminPlaceholder.tsx}, frontend/src/messages/en.json, frontend/src/mocks/handlers.ts, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (66, 9 new), build ✓. Browser (headless Chrome, mock mode): 47 checks at 1280 and 375 — guest redirect to staff login; student sees staff-only denial with no sidebar; Admin sees 9 sections and opens each; Coordinator sees 8, no Users link, `/admin/users` blocked with Back to dashboard; mobile drawer opens, lists 8 items, navigates and closes, no overflow at 375 or 1280; DataTable preview 23 fake rows: 10 per page, search across columns, empty search state with Export disabled, ascending/descending/cleared sort with `aria-sort`, page 2 range, 25 per page, CSV download named `registrations.csv` with BOM, header plus only the 11 filtered rows; no console errors beyond expected mock 401s. Temporary `/dev/admin-table` preview removed after the check.
- Blockers / questions: none.
- Requests for backend: admin endpoints (starting with `/api/admin/users` in T5.2) must enforce Admin/Coordinator roles server-side: 401 signed out, 403 for students and for Coordinators on Users/admin-only actions; keep the T5.1 role names `coordinator` and `admin`.

## 2026-12-17 21:15 | P1.4 frontend (T4.1 draft, T4.4, T4.6, T4.8, T4.9) | pushed to main

- Branch: main (fast-forwarded from feat/T4.1-contract-v1)
- Done: all P1.4 frontend work is on main. The entries below that say "not pushed" are now on main.
- Not done: backend tasks T4.1 approval, T4.2, T4.3b BE, T4.5, T4.7, T4.9 BE, and T4.10 integration.
- Checks: lint ✓, typecheck ✓, tests ✓ (57)
- Next step: backend reviews `docs/api-contract.md` draft; frontend can start P1.5 FE tasks.

## 2026-12-17 21:05 | T4.1 Contract v1 (frontend draft) | in progress (not pushed)

- Branch: feat/T4.1-contract-v1 (from feat/T4.9-link-enrollments)
- Done: filled `docs/api-contract.md` with the Phase 1 auth, account and enrollment endpoints as **draft** proposals for backend review: `POST /api/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `GET /api/auth/me`, `/auth/verify-email`, `/auth/verify-email/resend`, `/auth/forgot-password`, `/auth/reset-password`, `GET /api/auth/google` (including the `next`/`error=google` redirect rules), `POST /api/enrollments`, `GET/PATCH /api/me/profile`, `GET /api/me/enrollments`, `POST /api/me/link-enrollments/request` and `POST /api/me/link-enrollments/confirm`. Documented conventions: error shapes, field-error keys, session cookie names/attributes (`aa_access`, `aa_refresh`, `Path=/`), D5/D6 rules, 5-digit `STU-` IDs and 6-digit `ENR-` references. Endpoint shapes match the MSW mocks and frontend client types added in T4.3/T4.4/T4.6/T4.8/T4.9.
- Not done: backend review, edits and approval; statuses stay `draft` until both agree (frontend uses mocks until `ready`). Public catalog/inquiry/admin endpoints are outside T4.1 and not added.
- Files touched: docs/api-contract.md, PLAN.md
- Checks: docs only; no frontend code changed since the T4.9 checks (lint ✓, typecheck ✓, tests ✓ 57, build ✓).
- Next step: backend review of the draft contract; then T4.2/T4.5/T4.7 APIs and T4.10 end-to-end integration.
- Blockers / questions: backend sign-off on endpoints, cookie names (`aa_access`/`aa_refresh`, Path=/) and response shapes, especially `GET/PATCH /api/me/profile` and the link-enrollment OTP error codes.
- Requests for backend: review `docs/api-contract.md` and mark each endpoint `agreed`/`ready` when implemented; tell frontend any shape changes so client types and mocks can follow.

## 2026-12-17 20:45 | T4.9 Link guest enrollments (frontend) | done (not pushed)

- Branch: feat/T4.9-link-enrollments (from feat/T4.8-account-pages)
- Done: `/account/link-enrollment` inside the account shell (both locales). Signed-in student starts with a "Get a 6-digit code" card showing their account email; Send code calls `POST /api/me/link-enrollments/request`, then shows the "Check your email" step with the destination email, 10-minute expiry and a focused 6-digit code field (`inputMode=numeric`, `autoComplete=one-time-code`, non-digits stripped, max 6). Submitting validates exactly 6 digits, calls `POST /api/me/link-enrollments/confirm`; success shows "Enrollments linked" with the count (including a zero-linked message), focuses the heading and links to My enrollments / Back to account. Errors: field error for malformed code, alerts for `otp_invalid`, `otp_expired`, `too_many_attempts`, `too_many_requests` and generic failure; resend clears the code and shows a status message; request/intro errors for rate limit and generic failure; email-help link to Contact. Session loading skeleton and signed-out card. Strings under `Account.link` in en and km (draft). Page metadata.
- Schema/tests: `otpSchema` added to `features/account/schema.ts` with 2 tests (exact 6 digits, rejects short/long/non-numeric).
- Mocks: `POST /api/me/link-enrollments/request` requires session, returns `{sentTo, expiresInSeconds: 600}`; rate@example.com -> 429 `too_many_requests`; linkfail@example.com -> 500. `POST /api/me/link-enrollments/confirm` validates with `otpSchema`, requires session; code `123456` -> `{linked: 2}` (0 for empty@example.com), `111111` -> 400 `otp_expired`, `999999` -> 429 `too_many_attempts`, other codes -> 400 `otp_invalid`; linkfail@example.com -> 500.
- Not done: real backend T4.9 endpoints and OTP email (T5.9 template); T4.10 integration against real API; no code auto-submit on the 6th digit (user submits); no UI to choose which email to link (uses account email, per D6).
- Files touched: frontend/src/features/account/components/LinkEnrollmentFlow.tsx, frontend/src/features/account/schema.ts, frontend/src/features/account/schema.test.ts, frontend/src/app/[locale]/(account)/account/link-enrollment/page.tsx (removed .gitkeep), frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (57, 2 new), build ✓. Browser (headless Chrome, mock build): signed-out link page redirects to login with `next`; seeded student sees account email and active tab; Send code moves to code step, focuses the input and shows 10-minute expiry; empty submit shows the 6-digit error; non-digits are stripped (`12ab34` -> `1234`); `000000`, `111111` and `999999` show invalid, expired and too-many-tries alerts; resend clears the input and shows "A new code is on its way."; `123456` shows "We linked 2 past enrollments to your account." with focus on the heading and both links; `empty@example.com` shows zero-linked copy; `rate@example.com` shows the rate-limit alert; `linkfail@example.com` shows the generic error; 375 and 1280 no horizontal overflow; km page renders Khmer. Console/network only expected mock 401/400/429/500 responses.
- Next step: T4.10 integration once auth (T4.2), enrollment (T4.5) and profile (T4.7) APIs are merged; backend to review the T4.1 draft contract.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): `POST /api/me/link-enrollments/request` (session required) -> 200 `{sentTo, expiresInSeconds: 600}`, emails a 6-digit OTP to the account email (D6: 10-minute expiry, one use); 429 `{code: "too_many_requests"}`; 401. `POST /api/me/link-enrollments/confirm {code}` (session required) -> 200 `{linked: number}`, links every past guest enrollment whose verified email matches the account email and keeps the same `STU-` ID; 400 `{errors: {code: "codeInvalid"}}`; 400 `{code: "otp_invalid" | "otp_expired"}`; 429 `{code: "too_many_attempts" | "too_many_requests"}` (5 tries); 401. Link flow should be available to verified student accounts only; if no guest enrollments match, return `{linked: 0}` (200).

## 2026-12-17 20:15 | T4.8 Student account pages | done (not pushed)

- Branch: feat/T4.8-account-pages (from feat/T4.6-enrollment-form)
- Done: `/account` and `/account/enrollments` (both locales) inside a shared account layout: cream hero with breadcrumbs, "Student account" eyebrow, title, lead and a tab pill row (Profile, My enrollments, Link past enrollments); same active-tab styling as the auth switch. `/account` loads `GET /api/me/profile` after the session resolves and edits name (required, max 100), phone (required, `012-000-000` style), organization and position (optional, max 120); email and student ID are read-only in the side card; dirty indicator, disabled save until changed, saving state, field errors (client and server 400 `{errors}`), saved status message, saved changes reflected in the sidebar, save-error alert, load-error with retry, loading skeleton and signed-out card. Side card shows initials, name, email, student ID, email-change hint and a card linking to the T4.9 link-enrollments flow. `/account/enrollments` loads `GET /api/me/enrollments`: count pill, cards with category icon/tag, status chip (confirmed, pending, cancelled), title (links to course page), code, fee, reference, schedule (single day or date range + ICT time), venue, status, enrolled date and View course link; empty state with Browse courses and link-enrollments prompt; loading skeleton, error with retry and signed-out card. Strings under `Account` in en and km (draft). Metadata on both pages.
- Schema: `features/account/schema.ts` `profileInputSchema` (4 tests) shared by the form and mock PATCH.
- Mocks: `GET /api/me/profile` now includes `studentId` and follows per-page saved edits; `PATCH /api/me/profile` validates with `profileInputSchema`, needs the session cookies, returns the updated `{profile}`; `GET /api/me/enrollments` returns 4 fake enrollments (AI/HR/LAW/TAX, all three statuses). `profilefail@example.com` returns 500 on profile load/save and enrollments; `empty@example.com` returns an empty enrollments list. Also aligned the T4.6 `POST /api/enrollments` mock student ID to the 5-digit rule (`STU-2026-00042`).
- Not done: real T4.7 profile/enrollments API (static mock only); link-enrollments page (T4.9, tab and card already point there); no avatar upload or email/password change on the profile page (email change is a hint to contact the Academy); admin users can open `/account` but it is the student profile view.
- Files touched: frontend/src/features/account/**, frontend/src/app/[locale]/(account)/layout.tsx, .../account/page.tsx, .../account/enrollments/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (55, 4 new profile schema tests), build ✓. Browser (headless Chrome, mock build): signed-out `/en/account` and `/km/account/enrollments` redirect to login with `next`; signed-in profile loads SOK Malis / student@example.com / STU-2026-00042 / Example Co., Ltd / Operations Manager, save disabled until dirty; empty name and short phone show field errors; editing and saving shows "Your profile is saved." and updates the sidebar; enrollments shows count 4, all statuses, references, course links and fees; `empty@example.com` shows the empty state with Browse courses; `profilefail@example.com` shows load errors with Try again; header account menu works; 375 and 1280 have no horizontal overflow; km pages render Khmer headings. Console/network only expected mock 401/500 responses.
- Next step: T4.9 link guest enrollments flow, then draft T4.1 contract endpoints.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): `PATCH /api/me/profile {name, phone, organization, position}` (session required) -> 200 `{profile: {studentId, name, email, phone, organization, position}}`; 400 `{errors: {field: key}}` with keys `nameRequired`, `nameTooLong`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`; 401 when signed out. Email and studentId are never changed by this endpoint. `GET /api/me/enrollments` (session required) -> 200 `{enrollments: [{reference, courseCode, courseTitle, category, mode, startsAt, endsAt, venue, fee, status, enrolledAt}]}` where `status` is `confirmed | pending | cancelled`; 401 when signed out. `GET /api/me/profile` returns the same profile shape including `studentId`.

## 2026-12-17 19:10 | T4.6 Enrollment form and confirmation | done (not pushed)

- Branch: feat/T4.6-enrollment-form (from feat/T4.4-session)
- Done: `/enroll` (both locales) with `?course=<code>`; course/batch dropdown over open, few and waitlist batches sorted by start date; form with name, email, phone, organization and position (required course, name, email, phone; optional organization and position); right-hand course summary updates with the selected batch (code, format, category, dates, venue, language, trainer, fee, seats, certificate) using the existing course components. Signed-in students see their profile from `GET /api/me/profile` prefilled and editable, with a note; guests see a "Log in to use your saved profile" link that returns to the same locale and batch after login. Schema in `features/enrollment/schema.ts` with keys under `Enroll.errors`; field errors, 400 server field errors, and 409/404 batch states (`already_enrolled`, `course_full`, `registration_closed`, `course_not_found`) with generic alert fallback; 429 and network failures get the generic alert. Success replaces the form with a confirmation panel: focused heading, enrollment reference, student ID, course code/title/category, dates, venue, fee and numbered next steps (webinar link for `online_live`; account link for guests; My enrollments note for students). Closed batch query shows ClosedNotice with links to the course and catalog; unknown or missing batch shows the form with empty summary; loading skeleton while session/profile load. Strings under `Enroll` in en and km.
- Mocks: `POST /api/enrollments` validates with `enrollmentSchema`, returns 201 `{reference: "ENR-2026-000123", studentId: "STU-2026-000042"}`; 409 for course `closed`, `duplicate@example.com` (already_enrolled), `full@example.com` (course_full); 404 for unknown batch; 500 for `@fail.example.com`. `GET /api/me/profile` needs the session cookies and returns fake profile `SOK Malis`.
- Not done: backend T4.5 enrollment API and T4.7 profile API (mock/static data only); account pages (T4.8); confirmation is an inline view on `/enroll` (reload returns to the form; reference is also emailed by the API in T4.5); no waitlist signup flow; no payment (Phase 1).
- Files touched: frontend/src/features/enrollment/**, frontend/src/app/[locale]/(public)/enroll/page.tsx, frontend/src/lib/api/client.ts, frontend/src/mocks/handlers.ts, frontend/src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (51, 7 new: schema validation, enrollable batches, link helpers), build ✓. Browser (headless Chrome, mock build): 1280 guest with `?course=AI2604-101` prefilled course and summary; empty submit shows 3 field errors; submit shows reference, student ID, course, dates and next steps with focus on heading; duplicate and full emails show 409 alerts; closed `BUS2702-101` shows closed notice with no form; empty `/enroll` allows choosing a batch, summary updates and login `next` keeps locale and course; signed-in student gets profile prefilled (SOK Malis, student@example.com, 012-000-042, Example Co., Ltd, Operations Manager) and the signed-in note; km page renders Khmer title; 375 and 1280 no horizontal overflow; no console errors (mock 401/409 network log lines expected).
- Next step: T4.8 account pages against `GET /api/me/profile` and `GET /api/me/enrollments`, or hand T4.1/T4.5/T4.7 requests to backend.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): `POST /api/enrollments {courseCode, name, email, phone, organization, position, locale}` with optional session cookie (signed-in student's identity comes from the session, never the body email) -> 201 `{reference: "ENR-YYYY-NNNNNN", studentId: "STU-YYYY-NNNNNN"}`; checks published, deadline, capacity and duplicate; creates or matches Student by verified email (D5, `STU-` at first enrollment); sends confirmation email; stores `paymentStatus: "not_required"`. Errors: 400 `{errors: {field: key}}` with the keys in `features/enrollment/schema.ts` (`courseRequired`, `nameRequired`, `nameTooLong`, `emailInvalid`, `phoneRequired`, `phoneInvalid`, `organizationTooLong`, `positionTooLong`); 404 `{code: "course_not_found"}`; 409 `{code: "already_enrolled" | "course_full" | "registration_closed"}`; 401 never blocks guests. `GET /api/me/profile` (session required) -> 200 `{profile: {name, email, phone, organization, position}}` or 401; for a student with no saved profile yet return empty strings (the form falls back to the session name/email, and a 404 is also tolerated).

## 2026-12-17 18:30 | Scroll reveal on every page (no task ID, requested by Saifudine) | done (not pushed)

- Branch: feat/T4.4-session (separate commits)
- Done: `components/site/ScrollReveal.tsx` (mounted once in the locale layout) and CSS in `globals.css`, copying the motion of the firm's live site (its own IntersectionObserver reveal, read from the rendered page): blocks below the fold fade in over 0.7 s and slide 28 px up, or 40 px from the left/right in two-column rows (20 px under 600 px), easing cubic-bezier(.2,.7,.2,1), 90 ms stagger across rows of three or more; once per block; shown at once on keyboard focus; off with reduced motion. Blocks are found automatically (items of `.grid` / `.flex-wrap` rows at least 80 px tall, else whole sections), so no page needed editing; content that streams in later is picked up by a MutationObserver. Nothing is hidden without JavaScript or on the first screen. `#main-content` clips horizontal overflow.
- Also: main nav items grow a soft pill on hover (0.3 s, off with reduced motion).
- Checks: lint ✓, typecheck ✓, tests ✓, build ✓. Browser 1280 and 375: Home, Courses, a course page, About (km), Contact, an event page, Membership: nothing hidden on the first screen, all revealed after scrolling, no leftover attributes, no horizontal overflow, no console errors.
- Not done: the live site's page-enter animation and image zoom on card hover.

## 2026-12-17 17:30 | T4.4 Session handling | done (not pushed)

- Branch: feat/T4.4-session (from main)
- Done: `lib/auth/session.tsx` (`SessionProvider` in the locale layout, `useSession()` with loading / signed-in / signed-out from `GET /api/auth/me`, `logout()` then a full load of home). `apiFetch` refreshes once on a 401 (one shared `POST /api/auth/refresh` for parallel calls; never for login, register and the other auth-flow calls) and retries; if it still gets a 401 on `/account` or `/admin`, it sends the user to login with `?next=`. `proxy.ts` redirects `/account` (both locales) and `/admin` to `/<locale>/login?next=...` when neither session cookie is present; it now also runs for `/admin` (passes it through without locale handling). Header: Login button becomes an account menu (initials, name, "My account"; items My account, My enrollments, Admin portal for non-students, Log out; Radix dropdown from shadcn, no new package); a blank of the same width while the session loads. Mobile menu: My account and Log out. Strings under `Nav` (en, km draft). Tokens never reach JavaScript in the real app; the API sets and reads them.
- Mocks: login sets the cookies, `me`, `refresh` and `logout` follow them; access lasts 60 s in mock mode so the refresh path runs; admin@example.com gets the admin role. Mock cookies are readable by JavaScript (MSW cannot mock httpOnly cookies); the real ones must be httpOnly.
- Not done: `/account` pages (T4.8; signed-in users get the 404 page there for now). Admin pages must still check the role (a student passes the proxy; only cookie presence is checked there). No Admin portal link in the mobile menu.
- Files touched: frontend/src/lib/auth/{routes.ts,session.tsx}, src/lib/api/{client.ts,client.test.ts}, src/proxy.ts, src/components/site/{AccountMenu,MobileNav,SiteHeader}.tsx, src/components/ui/dropdown-menu.tsx (shadcn), src/app/[locale]/layout.tsx, src/mocks/handlers.ts, src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (44, 6 new: refresh once, give up, shared refresh, no refresh on login, protected paths, login URL), build ✓. Browser (headless Chrome, mock build): signed out, `/km/account` goes to `/km/login?next=%2Fkm%2Faccount` and `/admin` to `/en/login?next=%2Fadmin`; login lands on `next` with the account menu in the header; after the access cookie expires a reload calls me, refresh, me and stays signed in; menu shows My account, My enrollments, Log out; Log out returns to `/en` with the Login button; 375 km mobile menu shows My account and Log out, no overflow; no console errors.
- Blockers / questions: none.
- Requests for backend (for T4.1 contract): cookies `aa_access` (15 min) and `aa_refresh`, both httpOnly, Secure, SameSite=Lax and **Path=/** (the proxy checks that one of them exists before showing `/account` and `/admin`; a refresh cookie scoped to `/api/auth` would log people out of those pages every 15 minutes). `GET /api/auth/me` -> 200 `{user: {id, name, email, role}}` or 401; `POST /api/auth/refresh` -> 200 with new cookies (rotating) or 401; `POST /api/auth/logout` -> clears both cookies and revokes the refresh token. Any protected endpoint returns 401 when the access token has expired, so the frontend can refresh.

## 2026-12-17 16:30 | T4.3 Auth pages | done (on main)

- Branch: feat/T4.3-auth-pages (from main)
- Done: `/login` and `/register` from the prototype's Auth screen (card with a Log in / Create account switch, dark "With an account" panel, "Browse courses" guest card); `/verify-email`, `/forgot-password` and `/reset-password` in the same card without the panel. Sign-up asks only for full name, email, password, confirm password and the "link my guest registrations" box (Saifudine dropped phone, organization and position). Login has "Keep me logged in" and "Forgot password?"; after login it goes to `?next=` (same-site paths only, `safeNext`) or home, with a full page load so the header sees the cookie. No account enumeration: register, resend and forgot always show the same "check your email" text; a bad login says "email or password is not right". Separate messages for unverified email (403, with a link to resend) and too many tries (429). Verify email runs once per token (guarded against the dev double effect). Strings in `Auth` (en, km draft). MSW mocks for all six endpoints (test accounts in the comment at the top of `mocks/handlers.ts`).
- Also, as Saifudine asked: the main nav has no grey pill any more (same white as the header); hover is a faint tint.
- Phase 1 changes to the prototype: no sample student ID box in the side panel (Saifudine); side panel benefits no longer promise payments, certificates or member prices; no "Academy staff? Sign in to the admin panel" link (admin login comes with T5); no "By creating an account you agree to the Terms and Privacy Policy" line (no such pages yet).
- Not done: session handling, protected routes and the header showing the signed-in user (T4.4). No show-password toggle.
- Files touched: frontend/src/features/auth/**, src/app/[locale]/(auth)/*/page.tsx, src/lib/api/client.ts, src/mocks/handlers.ts, src/messages/{en,km}.json, src/components/site/MainNav.tsx, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (38, 6 new), build ✓. Browser (headless Chrome, mock build): 1280 en login/register match the prototype; 375 km register and forgot, 375 en reset: no overflow, one h1; every flow above checked against the mocks, no console errors.
- Blockers / questions: Academy approval of the Khmer wording; Terms and Privacy pages if sign-up should link to them.
- Added later, as Saifudine asked: "Continue with Google" button with an "or use your email" divider on login and register; `/login?error=google` shows an error. Not mocked (MSW cannot catch page navigations), so the button 404s until the backend route exists. New task T4.3b in PLAN.
- Requests for backend (for T4.1 contract): `GET /api/auth/google?locale=&next=` -> redirect to Google; callback creates or finds the account by verified Google email, sets the session cookies and redirects to `next` (same-site paths only) or `/<locale>`; on failure or cancel redirects to `/<locale>/login?error=google`. `POST /api/auth/register {name, email, password, linkGuestEnrollments, locale}` -> 202 for new and existing emails alike (email the existing owner instead); `POST /api/auth/login {email, password, remember}` -> 200 `{user: {id, name, email, role}}` + cookies, 401 `invalid_credentials`, 403 `email_not_verified`, 429 `too_many_attempts`; `POST /api/auth/verify-email {token}` -> 200 or 400 `token_invalid`; `POST /api/auth/verify-email/resend {email, locale}` -> 202 always; `POST /api/auth/forgot-password {email, locale}` -> 202 always; `POST /api/auth/reset-password {token, password}` -> 200 or 400 `token_invalid`. Field errors as 400 `{errors: {field: key}}` with the keys in `features/auth/schema.ts`. Link lifetimes shown to users: verify 24 hours, reset 1 hour, one use each. `remember` sets the refresh-cookie lifetime; `linkGuestEnrollments` starts the T4.9 OTP flow after verification.

## 2026-12-17 15:15 | Session end (T3.5 to T3.7) | done (on main)

- Branch: main (T3.5, T3.5b, T3.6, T3.7 all pushed; feature branches can be deleted)
- Done this session: course and webinar detail pages, detail extras, header search (icon that opens a box), nav beside the logo, "Login" label, SEO basics.
- Not done: T3.5c outline PDFs (waiting for files); T3.8 waits for the backend merge.
- Next step: T4.3 Auth pages (login, register, verify email, forgot and reset password) on MSW mocks; the header Login button and course Register buttons already point to /login and /enroll.
- Checks: lint ✓, typecheck ✓, tests ✓ (32), build ✓
- Blockers / questions: set `NEXT_PUBLIC_SITE_URL` per environment; Academy approval for course FAQ answers and Khmer wording; trainer and event detail pages still show the dev "params outside Suspense" warning (fix: `export const instant = false`, as on the course page).
- Requests for backend: see the T3.5 and T3.5b entries (course detail fields).

## 2026-12-17 15:00 | T3.6 Search as an icon, nav beside the logo | done (on main)

- Branch: feat/T3.7-seo
- Done, as Saifudine asked: header search is an icon at every width; clicking it opens a search box over the header row (focus goes into the box; Escape, the close button or clicking away with nothing typed closes it and focus returns to the icon). The box was removed from the mobile menu. The main nav now sits beside the logo instead of in the middle (site header and dev member header).
- Checks: lint ✓, typecheck ✓, tests ✓ (32), prettier ✓. Browser 1280 en and 375 km: opens with focus in the box, Escape closes and refocuses the icon, "HR" lands on `/courses?q=HR`; 1024 km and 1280 en header: no overflow, logo on one line.

## 2026-12-17 14:30 | T3.6 Search (header box) and Login label | done (on main)

- Branch: feat/T3.7-seo (on top of T3.7)
- Done, as Saifudine asked: the header search is now an always-visible box styled like the catalog search (icon, pill, placeholder "Search courses or codes"), not an icon with a sheet. Box shows from 1280 px; from 1024 to 1279 px there is no room beside the full nav without wrapping the logo, so a search icon links to the catalog search box (`/courses#catalog-q`); below 1024 px the box is at the top of the mobile menu. Same in the dev member header. Header button now says "Login" (km "ចូល") instead of "Login / Register".
- Checks: lint ✓, typecheck ✓, tests ✓ (32), prettier ✓. Browser: 1024 en and km, 1280 en, 375 km menu: no overflow, logo on one line; submitting "LAW" at 1280 km lands on `/km/courses?q=LAW` with the query in the catalog box.

## 2026-12-17 14:00 | T3.7 SEO basics | done (on main)

- Branch: feat/T3.7-seo (stacked: feat/T3.5b-course-detail-extras -> feat/T3.6-search -> feat/T3.7-seo)
- Done: `lib/seo.ts` with `siteUrl` (from `NEXT_PUBLIC_SITE_URL`, already in `.env.example`) and `pageMetadata(title, description)`, used by every public page and the layout: title, description, Open Graph (site name, locale en_US / km_KH, type, image) and Twitter card. `metadataBase` in the layout. Default share image `app/[locale]/opengraph-image.tsx` (1200x630, English only). `app/sitemap.ts`: 34 public paths x 2 locales with hreflang alternates (static pages, every course, trainer and event). `app/robots.ts`: allows the site, blocks /admin, /dev and the account, auth and enroll pages, points to the sitemap. Course pages were already server-rendered and prerendered (T3.5). `vitest.config.ts` added only for the `@/` alias, so tests can import app code.
- Not done: no per-page canonical or hreflang `<link>` tags (the sitemap carries the alternates); share image uses the built-in font (no Khmer, no bold), and one image for all pages; no JSON-LD.
- Files touched: frontend/src/lib/seo.ts, src/app/{sitemap.ts,robots.ts,sitemap.test.ts}, src/app/[locale]/{layout.tsx,page.tsx,opengraph-image.tsx}, the 10 public page files (metadata line only), vitest.config.ts, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (32, 2 new), build ✓ (robots.txt and sitemap.xml static), prettier ✓. Dev server: robots.txt and sitemap.xml (68 URLs) correct; og/twitter title, description, locale and image on Home, a km course and a trainer page; image returns a PNG.
- Blockers / questions: staging and production must set `NEXT_PUBLIC_SITE_URL` to the real domain, or the sitemap and share links point at localhost.
- Requests for backend: none.

## 2026-12-17 13:30 | T3.6 Search | done (on main)

- Branch: feat/T3.6-search (from feat/T3.5b-course-detail-extras)
- Done: `components/site/HeaderSearch.tsx`: search icon in the site header (and the dev member header) opens a top sheet with a search box; a plain GET form to the localized `/courses`, so results use the catalog's existing `?q=` search. Catalog search box was already there (T3.4). Strings under `Nav` (en, km).
- Checks: lint ✓, typecheck ✓, tests ✓ (30). Browser 1280 en and 375 km: sheet opens with focus in the box, "KEO Dara" lands on `/courses?q=KEO+Dara` with 4 results, no overflow, no console errors.
- Not done: no suggestions while typing (not in PLAN).

## 2026-12-17 13:00 | T3.5b Course detail extras | done (on main)

- Branch: feat/T3.5b-course-detail-extras (from main)
- Done: webinar hero has Add to Google Calendar, Add to Outlook (new tab) and Download .ics (data URL, no route) built by `calendarLinks()` in `features/catalog/detail.ts` (UTC times, escaped text; tested). Course pages: FAQ accordion (laptop, switching batch, certificate; the certificate answer follows the course) next to "Who should attend", and a category-coloured poster stand-in beside "What you will learn" (decorative, hidden below 768 px). All `CourseDetail` strings translated to Khmer (draft). `export const instant = false` on `/courses/[code]` removes the dev "params outside Suspense" warning and keeps the real 404 for unknown codes (Suspense would stream a 200 first); pages stay prerendered.
- Not done: course outline and administrative PDFs need the files (T3.5c). Register and login links still 404 until T4.6 and T4.3. The trainer and event detail pages still show the dev warning; the same one-line fix works there.
- Files touched: frontend/src/app/[locale]/(public)/courses/[code]/page.tsx, src/features/catalog/{detail.ts,detail.test.ts,components/CourseDetail.tsx}, src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (30, 2 new), build ✓, prettier ✓. Browser (headless Chrome): 1280 en course, 1280 km webinar, 375 km course: no overflow, one h1, no console errors; unknown code 404.
- Blockers / questions: the Academy must approve the FAQ answers (bringing a laptop, switching batch) and the Khmer wording before launch.
- Requests for backend: course detail could add `faq: [{q, a}]` per course if answers differ by course, and `posterUrl`, `outlineUrl`, `adminDetailsUrl`.

## 2026-12-17 12:00 | T3.5 Course and webinar detail | done (on main)

- Branch: feat/T3.5-course-detail (from main)
- Done: `/courses/[code]` from the prototype's CourseDetail and WebinarDetail screens. Courses: cream hero with chips, title, code, summary, facts (dates, time, duration, venue, language, register by), batch picker (other batches link to their own pages), fee, Register as guest / Join the waitlist / closed note, login link; what you will learn, trainer card, certificate card, all batches table, who should attend. Webinars (`online_live`, D3): dark hero with date block, time, platform, language, certificate, register card with notes; agenda, speaker, who should attend, before the webinar, more live webinars. Unknown codes return 404. All courses prerendered per locale.
- Data: `deadline` added to every fake course (start minus 3 days, 17:00). Objectives and agendas for a few courses in `features/catalog/detail.ts`; other courses hide those sections. Batches are courses with the same category, level-part and title.
- Phase 1 changes to the prototype: no discount rows (out of scope), certificate card has no QR sample (QR verification is a later phase), no inline webinar form (Register goes to the enrollment form like courses).
- Not done: Register links to `/enroll?course=<code>` and login to `/login`; both pages come in T4.3 and T4.6 and 404 until then. New `CourseDetail` strings are English in km.json too (need a Khmer translation). Calendar links, PDF downloads, FAQ and poster moved to T3.5b in PLAN.
- Files touched: frontend/src/app/[locale]/(public)/courses/[code]/page.tsx, src/features/catalog/{data.ts,detail.ts,detail.test.ts,components/CourseDetail.tsx}, src/messages/{en,km}.json, PLAN.md
- Checks: lint ✓, typecheck ✓, tests ✓ (28, 4 new), build ✓, prettier ✓. Browser (headless Chrome): 1280 en course and webinar match the prototype layout; 375 km course and webinar, and a closed course: no overflow, one h1, no console errors except the dev warning below.
- Blockers / questions: dev mode warns that `params` is read outside `<Suspense>` ("instant-shell-url-data") on this page and on the existing trainer and event detail pages. Build is fine; worth one fix for all three later.
- Requests for backend: `GET /api/courses/:code` -> course fields from the catalog request plus `deadline`, `objectives: [{title, text}]`, `agenda: [{time, title, text}]` (webinars), `audiences`, trainer `{id, name, role, expertise}`, and `batches` (other offerings of the same course: code, startsAt, endsAt, durationLabel, deadline, status, seatsLeft).

## 2026-12-17 11:00 | Footer redesign (no task ID, requested by Saifudine) | done (on main)

- Branch: feat/footer-spacing, pushed to main on 2026-12-17.
- Done: `components/site/SiteFooter.tsx` is one evenly spaced row on desktop (logo | address, phone, email | Contact us + social icons) and a thin copyright bar; 373 px to 173 px tall at 1280. Phones stack left-aligned (360 px in km at 375). Removed the repeated "Ann & Associates Academy" heading and the visible "Follow us" label (kept as the icon list's aria-label).
- Checks: lint ✓, typecheck ✓; build not re-run. Browser 1280 en, 375 km, no overflow.
- Next step: T3.5 Course and webinar detail (PDF pages 23 to 25; prototype `project/CourseDetail.dc.html` and `project/WebinarDetail.dc.html`; catalog Register buttons already link to `/courses/<code>`).
- Working rules now (see memory): frontend only, no backend or database work; build on fake data in `features/<x>/data.ts`; plain English commit messages; tasks pushed straight to main after asking.

## 2026-12-17 10:30 | T3.4 Catalog page | done (not pushed)

- Branch: feat/T3.4-catalog (from main)
- Done: `/courses` from the prototype's Catalog screen and PDF pages 20 to 22: hero with search box and format pills, department chips with counts, filter sidebar (date range, level, duration, fee, trainer, language, audience, availability incl. certificate), toolbar (count, sort, grid/list), course cards, list view, pagination (9 per page), empty state, Suspense skeleton, `error.tsx`. Filters are a plain GET form (works without JS); on mobile it opens in a Sheet. All state in the URL: `q, category, format, level, duration, from, to, minFee, maxFee, trainer, lang, audience, avail, sort, view, page`; invalid values ignored, page clamped. 19 fake courses in `features/catalog/data.ts` (fake trainers, example venues), English only; UI strings under `Catalog` (km draft).
- Not done: Register / Join waitlist go to `/courses/<code>` (detail is T3.5). Real data waits for the backend merge (T3.8). `waitlist` filter also matches closed courses.
- Next step: T3.5 Course and webinar detail (PDF pages 23 to 25, prototype CourseDetail and WebinarDetail).
- Files touched: frontend/src/app/[locale]/(public)/courses/{page,error}.tsx, src/features/catalog/**, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (24, 14 new for the query parser/filters), build ✓. Browser: 1280 en matches the prototype; 375 km empty state, no overflow, filter sheet opens with focus inside; filters by category, format, trainer and search give the right counts; no console errors.
- Blockers / questions: none.
- Requests for backend: `GET /api/courses` should accept the same query params and return items with code, title, category, level (LPP), deliveryMode, startsAt/endsAt (+07:00), venue, trainer {id, name}, language, audiences, feeUsd, seatsLeft, status (open, few, waitlist, closed), certificate, plus total count and per-category counts for the chips.

## 2026-12-17 09:20 | T2.9b Member home prototype | done (awaiting review)

- Branch: feat/T2.9b-member-home (based on feat/T2.9-membership)
- Done: "Home (member)" screen added to the design prototype (`project/MemberHome.dc.html`, version 1797471589-83a8; SiteHeader got an optional `member-name` prop, guest screens unchanged; canvas sticky "Member view (Phase 2 design reference)"). Dev-only page `/dev/member-home` built from it: member header chip, hero with greeting and membership status card, member prices on the featured course, "My enrollments" strip, "Next courses at your member price"; the other Home sections are reused unchanged. Fake member SOK Malis, STU-2026-00042, ENR-2026-000123/000131. English only (`MemberHome` messages). Returns 404 in production.
- Member header has the shared mobile menu: `MobileNav` takes an optional `account` node that replaces Login (guest header unchanged).
- `i18n/request.ts`: routes with no locale segment (`/dev/*`) now fall back to the default locale instead of 404; invalid locales still 404.
- Not done: FAQ cost answer not changed for members; "My account" and "Manage membership" link to `#account`. Prices other than AI2604-101 are made up.
- Next step: push the stacked branches (T0.3 to T2.9b) and open PRs, or T2.10.
- Files touched: frontend/src/app/dev/member-home/page.tsx, src/features/member-home/**, src/i18n/request.ts, src/messages/en.json, PLAN.md (T2.9b added)
- Checks: lint ✓, typecheck ✓, tests ✓ (10), build ✓. Browser (dev server): 1280 and 375, no overflow, one h1, no console errors; /en, /km/membership 200.
- Blockers / questions: none.
- Requests for backend: none (Phase 2 will need member status, member prices and the member's enrollments).

## 2026-12-17 08:45 | T2.9 Membership info page | done (awaiting review)

- Branch: feat/T2.9-membership (based on feat/T2.8-contact)
- Done: `/membership` from the prototype's Membership screen (`project/Membership.dc.html` in the "A&A Training section replica" artifact; the PDF has no membership page). Sections in `features/membership/components/MembershipSections.tsx`: hero with plan card, how it works (3 steps), pricing example plus "discounts don't stack", manage your plan (renewal, cancel, expired, terms), then the shared `NextStep`. Strings under `Membership` in en and km (km is a draft).
- Phase 1 changes to the prototype (PLAN T2.9: benefits and terms only, no purchase): the price `$[PRICE]` shows "Coming soon" with a note; "Become a member" and "Join for $X / month" became "Ask about membership" links to `/contact#inquiry`, and the card ends with a "sign-up opens soon" label instead of a button; the terms placeholder now says the full terms will be published before membership opens.
- Not done: no loading or error file (static page, no data). Home's membership call to action (PLAN T2.4) is still not there; the prototype's Home has none.
- Next step: push the stacked branches (T0.3 to T2.9) and open PRs, or T2.10.
- Files touched: frontend/src/features/membership/components/MembershipSections.tsx, src/app/[locale]/(public)/membership/page.tsx, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (10), build ✓ (/en and /km/membership static). Browser: 1280 en and 375 km, no horizontal overflow, one h1, links keep the locale, no console errors.
- Blockers / questions: Academy management must approve the 10% member discount, the "discounts don't stack" rule, the renewal and cancel wording and the real terms before launch. The example course (AI2604-101, $40) is fake.
- Requests for backend: none for Phase 1.

## 2026-12-17 00:20 | T2.8 Contact page | done (awaiting review)

- Branch: feat/T2.8-contact (based on feat/T2.7-events)
- Done: `/contact` from PDF pages 18 to 19: dark hero with chips, contact directory (Law Firm, Co., Ltd, Academy; fake phones `012-000-2xx`, `@example.com` emails, map link to a generic Phnom Penh search), opening hours, location card with a map placeholder. Plus the inquiry form from PLAN (not in the prototype): react-hook-form + Zod (`features/contact/schema.ts`, tested), field errors with `aria-invalid`/`aria-describedby`, focus on the first invalid field, form-level error (`role="alert"`), success panel that takes focus. `lib/api/client.ts` (`apiFetch`, `ApiError`, `submitInquiry`; relative `/api`, hand-written types until `pnpm api:types`). MSW 3 mock of `POST /api/inquiries` (`src/mocks/`, `public/mockServiceWorker.js`), on only when `NEXT_PUBLIC_API_MOCKING=enabled` (added to `.env.example`); `x@fail.example.com` returns 500 to show the error state.
- New dependencies (approved by user): react-hook-form, zod, @hookform/resolvers (form validation, named in CLAUDE.md stack); msw (dev, mocks until the endpoint is ready).
- Not done: real map embed (placeholder until T1.4 content); TanStack Query not used (one mutation; plain async submit is enough, add when client fetching grows). Without mocking and without a backend proxy, the form shows the form-level error (no `/api` route yet).
- Next step: T2.9 Membership info page.
- Files touched: frontend/src/features/contact/**, src/app/[locale]/(public)/contact/page.tsx, src/lib/api/client.ts, src/mocks/**, public/mockServiceWorker.js, src/messages/{en,km}.json, package.json, pnpm-lock.yaml, .prettierignore, eslint.config.mjs, ../.env.example
- Checks: lint ✓, typecheck ✓, tests ✓ (10), build ✓ (with and without mocking), prettier ✓. Browser (375, en and km): empty submit shows 4 field errors and focuses Name; bad phone error; mock 500 shows the alert; success panel takes focus; no overflow; one h1. 1280 en screenshot matches the prototype layout.
- Blockers / questions: none.
- Requests for backend: T2.3 `POST /api/inquiries` body `{ name, email, phone?, topic: "training"|"events"|"membership"|"corporate"|"other", message, locale: "en"|"km" }`; 201 `{ id }`; 400 `{ errors: { [field]: code } }` with codes nameRequired, nameTooLong, emailInvalid, phoneInvalid, topicRequired, messageTooShort, messageTooLong (the form shows its own text for each code); 429 when rate limited. Same rules as `frontend/src/features/contact/schema.ts`. Also a Next.js rewrite or Caddy route from `/api/*` to the backend (`API_PROXY_TARGET`).

## 2026-12-16 23:40 | T2.7 Events list and detail | done (awaiting review)

- Branch: feat/T2.7-events (based on feat/T2.6-trainers)
- Done: `/events` (PageHero, Upcoming events soonest first, Past events most recent first, empty state with a link to courses) and `/events/[slug]` (cream hero with date block, category and type, past badge; About this event; info card with date, time, venue, type, category; "No registration needed" note and link to Contact, per D12). No events design exists in the prototype; styled like the About and webinar pages. Upcoming/past split in `features/events/split.ts` (tested), computed in a `"use cache"` function with `cacheLife("hours")` because cacheComponents forbids reading the clock during render. next-intl `timeZone: "Asia/Phnom_Penh"` in `i18n/request.ts`. Messages `Events` (km draft).
- Data: 3 fake events with fake venues in `features/events/data.ts` until T2.2.
- Not done: loading and error states (static data; add with the API in T2.10). Unknown slugs show the localized not-found page with HTTP 200 + noindex (same as trainers).
- Next step: T2.8 Contact (PDF pages 18 to 19). User approved react-hook-form, zod, @hookform/resolvers and msw (MSW mock for `POST /api/inquiries` until T2.3 is ready).
- Files touched: frontend/src/features/events/**, src/app/[locale]/(public)/events/**, src/i18n/request.ts, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓ (7), build ✓. Checked at 1280 (en list, km detail) and 375 (km list and detail): no overflow, no console errors, one h1.
- Blockers / questions: none.
- Requests for backend: T2.2 events API, proposed fields: `GET /api/events` -> `[{ slug, title, category, type, startsAt, endsAt, venue, summary, imageUrl }]` (ISO 8601 with offset; upcoming first, plus `?when=past`); `GET /api/events/:slug` -> same plus `description: string[]` (or rich text). Please add to `docs/api-contract.md`.

## 2026-12-16 23:10 | T2.6 Trainers directory and profile | done (awaiting review)

- Branch: feat/T2.6-trainers (based on feat/T2.5-about-pages)
- Done: `/trainers` from PDF page 11 (dark red hero, breadcrumbs, card grid: photo placeholder, name, headline, Role, Expertise, View profile) and `/trainers/[id]` (no design in the prototype; cream hero like About with breadcrumbs, photo, category, name, headline, role, Trainer ID and category, then About, Credentials, Courses with this trainer or an empty state linking to the category catalog, back link). Profiles prerendered per trainer and locale. Components in `features/trainers/components/`; messages `Trainers` (en; km is a draft).
- Data: fake trainers from CLAUDE.md in `features/trainers/data.ts` until T2.1. The prototype's real trainer names were not used.
- Not done: loading and error states (data is static; add with the API in T2.1). Unknown trainer IDs render the localized not-found page with `noindex` but HTTP 200 (cacheComponents streams the shell first; a real 404 needs a proxy check, documented by Next.js).
- Next step: review, then push the stacked branches in order and open PRs (user said no pushing yet).
- Files touched: frontend/src/features/trainers/**, src/app/[locale]/(public)/trainers/**, src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, tests ✓, build ✓. Checked at 1280 (en, km) and 375 (km directory and profile): no overflow, no console errors, one h1 per page.
- Blockers / questions: none.
- Requests for backend: T2.1 trainers API, proposed public fields (no email or phone): `GET /api/trainers` -> `[{ id, name, category, headline, role, expertise, photoUrl }]`; `GET /api/trainers/:id` -> same plus `bio`, `credentials: string[]`, `courses: [{ code, title }]` (published courses only). Please add to `docs/api-contract.md` (T0.10).

## 2026-12-16 22:25 | Review fixes on the stacked branches | done (not pushed)

- Branch: feat/T2.5-about-pages (one commit on top; covers code from T1.2, T2.4 and T2.5)
- Done: `/ponytail-review` of the whole stack plus four parallel reviewers (React/Next, accessibility, Tailwind tokens and messages, browser). Fixed:
  - Localized 404: `[locale]/not-found.tsx` + `[locale]/[...rest]/page.tsx` (next-intl pattern), `NotFound` messages. Under cacheComponents the 404 HTML is an empty shell that the client fills in (status is 404; verified in headless Chrome: Khmer text, header, `lang="km"`).
  - Titles: layout title template `%s | Ann & Associates Academy`; Home keeps its full title (templates skip the same-level page).
  - `LocaleSwitcher` keeps the query string; `MainNav` and `MobileNav` mark the current group link by path and query (`currentLink` in `nav-items.ts`); all three read `useSearchParams` inside Suspense.
  - Accessibility: full-strength focus rings (`ring-ring`, global `outline-ring`, ring offset on the red button), white text on the red band and the footer academy name, `aria-current` on dropdown links, mobile menu lists labelled by their group heading, `scroll-pt-28` on `html` (replaces per-section `scroll-mt-28`) so focused items are not hidden under the sticky header.
  - Lean: `ExpertiseSection` uses `ArrowLink underline`; `MobileNav` lost its unused `useState`; `PageHero` academy name from messages; off-token hex replaced by `bg-charcoal-from`.
  - Proxy matcher only skips exact `api`, `admin`, `dev` segments (a future `/development` page would have skipped locale routing).
  - Vitest 5 added (`pnpm test`), first test `nav-items.test.ts`.
- Not done: the footer/header wordmark keeps its red (logotypes are exempt from contrast). Active nav text stays brand red by user decision (D13, below AA on white).
- Browser check (6 pages, 375/768/1280, en and km): no console errors, no overflow, no clipped Khmer text, menus and FAQ keyboard-usable, locale switch and anchors correct. Only quirk: ArrowDown on a closed desktop dropdown moves to the next item (Radix default; Enter/Space open it).
- Next step: when the user allows, push the six branches in order (T0.3, T0.5, T0.6, T1.2, T2.4, T2.5) and open one PR each; then T2.6 Trainers (PDF pages 11 to 12).
- Files touched: frontend/src/app/[locale]/{layout,page,not-found}.tsx, [...rest]/page.tsx, globals.css, proxy.ts, components/site/{LocaleSwitcher,MainNav,MobileNav,nav-items,nav-items.test,PageHero,SiteFooter,SplitIntro,ArrowLink,Logo,NextStep}.tsx, components/ui/{button,accordion,navigation-menu}.tsx, features/home/components/{CoreCoursesSection,ExpertiseSection,HeroSection}.tsx, features/about/components/WhatWeDoSections.tsx, messages/{en,km}.json, package.json, pnpm-lock.yaml
- Checks: lint ✓, typecheck ✓, tests ✓ (4), build ✓, prettier ✓.
- Blockers / questions: Vitest 5 officially supports Node 22, 24 and 26+; this machine runs Node 25 (tests pass). Pin Node 24 in CI.
- Requests for backend: none.

## 2026-12-17 00:30 | Session end | handoff

- Branches (stacked, merge in this order; none pushed): feat/T0.3-scaffold-frontend, feat/T0.5-design-system, feat/T0.6-i18n, feat/T1.2-site-layout, feat/T2.4-home-page, feat/T2.5-about-pages.
- Next step: in the new session (ponytail plugin now enabled), run `/ponytail-review` on `feat/T2.5-about-pages` against `main`, fix findings, then push the branches and open PRs. After that: T2.6 Trainers (PDF pages 11 to 12).
- Dev server stopped. Design PDF pages rendered to PNG with a PDFKit Swift script (poppler not installed); browser checks used a Chrome DevTools script (no Playwright installed yet).

## 2026-12-17 00:20 | T2.5 About pages | done (awaiting review)

- Branch: feat/T2.5-about-pages (based on feat/T2.4-home-page)
- Done: `/about` (Who we are, PDF pages 7 to 8) and `/about/what-we-do` (What we do, PDF pages 9 to 10). New shared site components: `PageHero` (breadcrumb, huge title with red dot, lead, action, tagline row), `Breadcrumbs`, `SplitIntro`, `NumberedList`, `ArrowLink` (hash links render a plain `<a>`), `NextStep` (Home's next-step section now uses it). Page sections in `features/about/components/`. New type token `text-mega`. Messages: `About`, `Breadcrumbs`, `NextStep` (en from the prototype, km draft). Home "Our Expertise" heading got `id="expertise"` for the "Explore our expertise" link. PLAN: added T2.4b (Home events and trainer highlights, later) on the T2.4 branch.
- Not done: PLAN's T2.5 line lists mission, vision, partners and achievements; the prototype has purpose and principles but no partners or achievements section. Followed the prototype, as for Home; add with T1.4 content if the Academy wants them. Photos are dark placeholders (T1.4).
- Next step: T2.6 Trainers directory and profile (PDF pages 11 to 12) with the fake trainers from CLAUDE.md, or push the branches for review.
- Files touched: frontend/src/components/site/{PageHero,Breadcrumbs,SplitIntro,NumberedList,ArrowLink,NextStep}.tsx; src/features/about/**; src/features/home/components/{NextStepSection,ExpertiseSection}.tsx; src/app/[locale]/(public)/about/**; src/app/globals.css; src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. Checked at 1280, 1024 and 375 px, en and km; in-page anchor works; no console errors.
- Blockers / questions: none.
- Requests for backend: none.

## 2026-12-16 23:40 | T2.4 Home page | done (awaiting review)

- Branch: feat/T2.4-home-page (based on feat/T1.2-site-layout; merge the earlier branches first)
- Done: Home page from PDF pages 3 to 5 in `features/home/components/`: HeroSection (cream hero under the floating header, stats, dark card, featured course card), CoreCoursesSection (red band, 9 subjects linking to `/courses?category=<code>`, "We empower" audiences, curved edge), IntroSection (Who we are / What we do cards), ExpertiseSection (programs headline, Our Expertise poster and six items), VoicesSection (three testimonials), FaqSection (shadcn accordion, contact aside), NextStepSection. All text in `messages` under `Home` (en from the prototype; km is a first draft). Page metadata per locale. Placeholder `HomePage` messages removed.
- Not done: PLAN lists featured courses, upcoming events and trainer highlights for Home; the prototype has none of these sections except one featured course, so I followed the prototype. Featured course and hero stats are static in `features/home/data.ts` until the Courses API is wired (T2.10/T3.8). No photos: the hero card and expertise poster use the prototype's dark gradients until real images arrive (T1.4).
- Next step: confirm with the user whether Home also needs events and trainer sections; then T2.5 About pages (PDF pages 7 to 10) or T1.3 base components.
- Files touched: frontend/src/features/home/**, src/app/[locale]/page.tsx, src/components/ui/accordion.tsx (shadcn), src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, build ✓ (/en and /km static), tests n/a. Checked at 1280 and 375 px in en and km; FAQ opens and closes; no console errors.
- Blockers / questions: FAQ answers are written by me from facts in the prototype (language shown per course, certificate of completion, fees in USD); the Academy must approve them. Subject-to-category mapping (Cybersecurity to IT; Business Management, Digital Marketing and Financial Management to BUS; Tax Planning to TAX) needs sign-off.
- Requests for backend: a way to mark a course or offering as featured for the Home hero (for example `GET /api/courses?featured=true`).

## 2026-12-16 23:00 | T1.2 Site layout | done (awaiting review)

- Branch: feat/T1.2-site-layout (based on feat/T0.6-i18n; merge T0.3, T0.5, T0.6, then this)
- Done: `SiteHeader` (floating white bar, wordmark logo, nav pill group with Training and About dropdowns via shadcn NavigationMenu, Membership, Contact, compact locale switch, red Login / Register), `MobileNav` (below lg: sheet with grouped links, locale switch, Login), `SiteFooter` (dark footer: logo, Contact us, address, phone, email, Follow us, copyright year via `"use cache"`). Skip-to-content link; `<main id="main-content">` now lives in `app/[locale]/layout.tsx`, so pages render a `<div>`, not `<main>`. Nav config in `components/site/nav-items.ts`; contact details in `lib/site-config.ts` (fake: 012-000-111, academy@example.com, placeholder address and social URLs). Resources menu (Certificates, News) hidden (D11). Khmer: eyebrow 0.875rem.
- Routes the nav links to (pages not built yet, so they 404 for now): `/courses` (+ `?duration=short|long`, `?mode=online_live`), `/events`, `/about`, `/about/what-we-do`, `/trainers`, `/membership`, `/contact`, `/login`. T1.1 should confirm these in `docs/sitemap.md`.
- Not done: official logo file (text wordmark for now, T1.4 content request).
- Next step: T1.3 base components (`/dev/components`), or T2.4 Home page from PDF pages 3 to 5.
- Files touched: frontend/src/components/site/{SiteHeader,SiteFooter,MainNav,MobileNav,Logo,LocaleSwitcher,SocialIcons}.tsx, nav-items.ts; src/components/ui/{navigation-menu,sheet}.tsx (shadcn); src/lib/site-config.ts; src/app/[locale]/{layout,page}.tsx; src/app/globals.css; src/messages/{en,km}.json
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. Checked in Chrome at 1280, 768 and 375 px (en and km), Training dropdown open, mobile menu open with focus on Close; no console errors.
- Blockers / questions: "Online learning" links to live webinars (`online_live`, D3); video learning is out of Phase 1 scope.
- Requests for backend: none.

## 2026-12-16 22:30 | T0.6 i18n | done (awaiting review)

- Branch: feat/T0.6-i18n (based on feat/T0.5-design-system; merge T0.3, then T0.5, then this)
- Done: next-intl 4.17 with locale routing `/en` and `/km` (D7). `src/i18n/{routing,navigation,request}.ts`, `src/proxy.ts` (Next 16 renamed middleware to proxy), plugin in `next.config.ts`, locale read through `next/root-params`, so `/en` and `/km` are statically prerendered. `localeDetection: false`: everyone lands on `/en`; Khmer is chosen with the switcher. `messages/en.json` and `km.json` (Khmer strings are a first draft; need a native speaker check), typed keys via `src/global.d.ts`. `LocaleSwitcher` in `components/site` (reused by the header in T1.2). Root layout moved to `app/[locale]/layout.tsx`; `/dev/*` (and later `/admin`) have their own English-only root layout and are skipped by the proxy. Fonts shared from `app/fonts.ts`. Khmer typography override (no negative tracking, taller lines).
- Not done: nothing for this task. Starter files in `frontend/public/*.svg` are unused now; delete when convenient (left in place, deleting files needs your OK).
- Next step: T1.2 site layout. Build `SiteHeader` (logo, Training/About/Resources dropdowns, Membership, Contact, Login / Register, locale switch, mobile menu) and `SiteFooter` from PDF pages 1 and 2 with fake contact details; hide Certificates and News (D11).
- Files touched: frontend/{next.config.ts,package.json,pnpm-lock.yaml,pnpm-workspace.yaml,src/proxy.ts,src/global.d.ts,src/i18n/_,src/messages/_,src/app/[locale]/{layout,page}.tsx,src/app/dev/layout.tsx,src/app/fonts.ts,src/app/globals.css,src/components/site/LocaleSwitcher.tsx}
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a. `/` 307 to `/en`, `/en` and `/km` 200 with the right `lang`, switcher changes the sample string, `/dev/tokens` 200 without a locale.
- Blockers / questions: next-intl pulls `@parcel/watcher` and `@swc/core` (its message extractor); their install scripts are blocked in `pnpm-workspace.yaml` like `sharp`.
- Requests for backend: none.

## 2026-12-16 22:05 | T0.5 Design system base | done (awaiting review)

- Branch: feat/T0.5-design-system (based on feat/T0.3-scaffold-frontend; merge T0.3 first)
- Done: shadcn/ui init (radix base, `radix-nova` style, lucide icons; adds `radix-ui`, `class-variance-authority`, `cn` (shadcn's clsx+tailwind-merge replacement), `tw-animate-css`, `shadcn`). Tokens sampled from the prototype into `src/app/globals.css`: brand red #e93d36, deep red #b63433, red section gradient, ink #252422, cream #f5f4ef, page #f9fbfc, charcoal, footer #18211b, six category colors (AI, LAW, TAX, HR, IT, BUS), five card statuses, radius 16px base, type scale (`text-display`, `text-title`, `text-subtitle`, `text-lead`, `.eyebrow`, `.container-site`). Fonts via `next/font`: Google Sans Flex (Latin), Kantumruy Pro (Khmer fallback in the same stack), Google Sans Code for course codes and IDs. Button restyled as brand pills (default, outline, secondary, inverse, ghost, link). `/dev/tokens` page (404 in production).
- Not done: dark mode (prototype is light only).
- Next step: T0.6 i18n. Install next-intl, move the root layout under `src/app/[locale]/`, add `messages/en.json` and `km.json`, locale routing `/en` and `/km`. Then T1.2 header and footer from PDF pages 1 to 2.
- Files touched: frontend/{components.json,package.json,pnpm-lock.yaml,src/app/globals.css,src/app/layout.tsx,src/app/dev/tokens/page.tsx,src/components/ui/button.tsx,src/lib/utils.ts}
- Checks: lint ✓, typecheck ✓, build ✓, tests n/a; `/dev/tokens` checked at 1280 and 375 px (headless Chrome).
- Blockers / questions: Google Sans Code for codes is my choice (the prototype uses a monospace face; CLAUDE.md names only the two text fonts). Confirm or name another.
- Requests for backend: none.

## 2026-12-16 21:50 | T0.3 Scaffold frontend | done (awaiting review)

- Branch: feat/T0.3-scaffold-frontend
- Done: `create-next-app@latest` (Next.js 16.5.1, React 19.3, Tailwind 4.3, ESLint 10, TypeScript strict, App Router, `src/`, alias `@/*`) scaffolded in a temp folder and moved into `frontend/`, keeping the T0.2 placeholder tree. Added Prettier + eslint-config-prettier, scripts `typecheck` (`next typegen && tsc --noEmit`), `format`, `format:check`. pnpm 12.29 installed globally (Node 25 has no corepack).
- Not done: `pnpm test` script (Vitest arrives with the first unit tests).
- Next step: T0.5 design system base. Extract tokens from the prototype PDF (pages rendered with PDFKit; poppler is not installed), install shadcn/ui, set up Google Sans Flex + Kantumruy Pro, build `/dev/tokens`.
- Files touched: frontend/{package.json,pnpm-lock.yaml,pnpm-workspace.yaml,next.config.ts,tsconfig.json,eslint.config.mjs,.prettierrc.json,.prettierignore,AGENTS.md,README.md,public/_,src/app/_}
- Checks: lint ✓, typecheck ✓, build ✓, dev serves 200 ✓, tests n/a
- Blockers / questions: `create-next-app` default pins ESLint 10 while eslint-plugin-import / jsx-a11y declare peers up to 9; lint runs fine, warning only. Design PDF uses real names and contacts (trainers, phones, emails, address); pages will use the fake data from CLAUDE.md instead. PDF includes payment QR and certificate UI, which are out of Phase 1 scope.
- Requests for backend: none.

## 2026-12-16 21:15 | T0.2 Repo skeleton | in progress

- Branch: feat/T0.2-repo-skeleton
- Done: README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml (PostgreSQL 16, Mailpit), docs/ (progress, decisions, api-contract and sitemap placeholders), .claude/agents/ (advisor, coder, explorer). frontend/ folder tree from CLAUDE.md "Frontend structure" (placeholders only, no app code) with frontend/README.md; backend/ placeholder README only. Local git repo created.
- Not done: push to GitHub; protect `main` (PR plus 1 review); coworker clone test.
- Verified locally: `docker compose up -d` (Docker via Colima) starts PostgreSQL 16.16 and Mailpit, both healthy; Mailpit UI returns 200 on :8025.
- Next step: create the private GitHub repo `aa-ams`, push `main` and `feat/T0.2-repo-skeleton`, protect `main` (note: a free personal account cannot protect branches on a private repo; may need an organization or GitHub Pro), add the coworker as collaborator.
- Files touched: frontend/**, backend/README.md, README.md, .gitignore, .editorconfig, .env.example, docker-compose.yml, docs/_, .claude/agents/_
- Checks: lint n/a, typecheck n/a, tests n/a (no apps yet); compose config ✓, compose up ✓
- Blockers / questions: package manager not decided (README leaves commands out); design PDF in repo root is git-ignored (`*.pdf`); GitHub repo owner and URL needed.
- Requests for backend: confirm API port 3001 and `/api` prefix (used in .env.example); confirm DATABASE_URL variable name works for your ORM choice.
