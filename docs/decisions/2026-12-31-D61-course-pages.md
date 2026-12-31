# D61 Course pages after the Coursera layout

- Date: 2026-12-31
- Status: accepted for building on mocks; the new API fields wait for the backend
- Decided by: Saifudine (Coursera course page as the reference), details by the frontend

## Question

The course pages looked unfinished: the same dates and prices twice, grey boxes for photos, and no outline for most courses. What should a course page show, and in what order?

## Decision

- One layout for classes, live webinars and video courses, after the course page of Coursera, in our own colors and fonts. For these pages it replaces the prototype and screen 3 of the LMS canvas.
- Order: title, summary and trainer; price and register card; four key facts; links to the sections; what you learn; skills; details; modules or agenda; trainer; dates; questions; other courses.
- The card stays beside the text on a computer. On a phone the price and the register button stay at the bottom of the screen while the button of the card is out of sight. Video courses have the card before the modules instead, and no section links, "what you learn" or skills.
- A course that is over or full offers a link to the contact page, and other courses that are open.
- We show no ratings, reviews or number of students, because we have no real ones. They need a decision and an API of their own.
- Trainers show their initials until the API has photos.

## Consequences

- `GET /api/courses/:code` needs `skills` and `outline` (draft in `docs/api-contract.md`). Until then the text is sample content in `frontend/src/features/catalog/detail-content.ts`, and real courses need real text before launch.
- The notes about the level ("No experience needed") are general texts for each level, not for each course (proposed).
