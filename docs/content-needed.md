# Content needed from the Academy (T1.4)

Requested from the supervisor / Product Owner. Phase 1 pages are built with clearly marked placeholder content until these arrive. **Send this list once, logged in `docs/progress.md`.** No real personal data or live contact details belong in the repository until the Academy approves them.

Status: **sent / awaiting reply** — update when the Academy replies.

## 1. Brand and contact details

| Item | Used on | Current placeholder | Approve / supply |
| --- | --- | --- | --- |
| Official logo | Header, footer, admin sidebar | `frontend/public/academylogo.png` | Confirm this is the final file (and a square mark if wanted for favicons) |
| Favicon / app icon | Browser tab (`src/app/icon.*`) | None yet | PNG or SVG at 512 px |
| Academy phone number | Header, footer, Contact, Home FAQ | `012-000-111` | Real number and office hours |
| Academy email | Footer, Contact, Home FAQ | `academy@example.com` | Real inbox for contact-form alerts and student enquiries |
| Office address | Footer, Contact | Placeholder Phnom Penh address in messages | Full address (English + Khmer) |
| Map location | Contact page | Generic Phnom Penh Google Maps search link | Google Maps place link or embed URL, or confirm a static map image |
| Social links | Footer | Facebook and LinkedIn example URLs | Official page URLs, or say to remove icons |

## 2. Page copy and images

| Item | Used on | Current placeholder | Approve / supply |
| --- | --- | --- | --- |
| Home hero stats | Home hero | "1 core course / 3 growth tracks / 6 capability areas" | Final numbers or approve as-is |
| Home hero card & expertise poster images | Home | Dark gradients | Photos or artwork (16:9 / portrait) |
| About page: mission, vision, partners, achievements | `/about` | Prototype purpose and principles only | Final text, partner logos, achievements list |
| About "What we do" photo | `/about/what-we-do` | Dark placeholder | One landscape photo of the classroom/academy |
| Membership benefits, price, discount rules, renewal and cancel terms | `/membership` | Price "Coming soon", 10% example discount, "discounts don't stack" wording | Final terms before launch (phase 2 will sell membership; phase 1 only displays info) |
| Contact map embed | `/contact` | Placeholder box | Map embed code or link |
| Site footer copyright name | Footer | "Ann & Associates Academy" | Confirm legal name for the copyright line |

## 3. Courses, events, trainers (also used as seed data)

| Item | Used on | Current placeholder | Approve / supply |
| --- | --- | --- | --- |
| Course list (code, title, category, level, pace, dates, deadline, mode, venue, fee USD, language, audience, certificate, summary, objectives, agenda) | Catalog, course detail, enroll, admin courses | 19 fake courses (`features/catalog/data.ts`) | Approved Phase 1 course list or confirmation to launch with the fake seed data until updated in admin |
| Course FAQ answers | Course detail | Answers written from the prototype (laptop, switching batch, certificate) | Approve or replace |
| Course outline PDFs and administrative details PDFs | Course detail (T3.5c) | Not shown | PDF files + who uploads them; backend needs `outlineUrl` / `adminDetailsUrl` fields |
| Course poster image | Course detail | Category-coloured stand-in | Poster files per course (or approve stand-ins for Phase 1) |
| Webinar dates, times, platform and agenda | Course detail (webinar) | Fake AI webinar | Approved webinar schedule |
| Events list (title, category, type, start/end, venue, summary, description, image) | Events list/detail, Home upcoming, admin events | 3 fake events | Approved upcoming events; confirm if event images are needed |
| Trainer bios, photos and credentials | Trainers directory/profile, course detail, Home highlights | 6 fake trainers, one per category (Dr. KEO Dara, Mr. CHAN Rithy, Ms. LIM Sopheap, Mr. SOK Vannak, Ms. PHAN Sreyleak, Mr. NHEM Samnang) | Approved trainer profiles and portrait photos (JPEG/PNG/WebP, at least 800 px wide) |

## 4. Localization and policy

| Item | Used on | Current placeholder | Approve / supply |
| --- | --- | --- | --- |
| Khmer translations | All public/auth/account pages (`messages/km.json`) | Draft translations by the frontend team | Native-speaker review of Khmer UI strings and content |
| Privacy policy and terms of use | Footer (once linked) / enrollment consent | Not written | Final policy pages or links; required before collecting real enrollments |
| Email sender identity | Verification, reset, link-OTP, enrollment confirmation and inquiry alert emails (T5.9) | `no-reply@example.com`, `inbox@example.com` | From name/address and reply-to inbox; Resend domain verification (D9) |
| Social/announcement copy | Home and event pages | Prototype copy | Confirm or replace marketing copy |

## 5. Decisions shaped by content answers

- D1/D2: subject naming for BUS/IT codes and whether offerings (batches) are separate records — frontend uses one course = one offering in Phase 1 until told otherwise.
- D3: a webinar is a course with mode `online_live`.
- D8: fees are displayed in USD; no payment is taken in Phase 1.
- Hero stats and FAQ answers may change once the Academy approves the above.

## Handoff

Once content arrives, replace placeholders in `frontend/src/messages/{en,km}.json`, `frontend/src/lib/site-config.ts`, `frontend/src/features/{catalog,events,trainers,about,contact}/data.ts`, and add public files under `frontend/public/`. Update `docs/progress.md` with what changed.
