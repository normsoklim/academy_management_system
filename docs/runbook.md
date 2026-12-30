# Runbook: deploy, restart, restore

**Status: draft (T5.16).** Staging and production are not provisioned yet (T5.14) and the backend
repo has not landed (T0.4). Every value in `<angle brackets>` is a placeholder to confirm when the
VPS, DNS and secrets exist. Do not treat these commands as tested until the T5.14 staging deploy
has run and the first restore drill has passed.

## What runs where

One VPS in Singapore runs everything behind Caddy with HTTPS. No Supabase, Neon or other hosted
database (D14).

| Service        | Image / build                         | Port (internal) | Notes                                             |
| -------------- | ------------------------------------- | --------------- | ------------------------------------------------- |
| `caddy`        | `caddy:2-alpine`                      | 80, 443         | TLS, `/api/*` to `api`, everything else to `web` |
| `web`          | built from `frontend/` (Next.js)      | 3000            | `next start`, production build, no MSW           |
| `api`          | built from `backend/` (NestJS)        | 3001            | prefix `/api`; runs Prisma migrations on release  |
| `postgres`     | `postgres:16-alpine`                  | 5432 (internal) | volume `postgres-data`                            |
| `backup` (cron)| host cron + `pg_dump`                 | -               | nightly dump copied off the server                |

Email in staging and production goes through Resend (D9). Mailpit is local only. Secrets live only
in the server `.env` file, never in git or CI logs.

## Server layout (expected)

- `/srv/aa-ams/app`: checkout of `main` (or the release tag) with production compose file.
- `/srv/aa-ams/.env`: server-only secrets (mode `600`, owned by the deploy user).
- `/srv/aa-ams/backups`: local copy of the nightly database dump before it is copied off-site.
- Caddy config and TLS certificates in the `caddy-data` and `caddy-config` volumes.

## Environment variables

Set in `/srv/aa-ams/.env` (see `.env.example` for local names). Values are never committed or
pasted in chat or tickets.

- Database: `DATABASE_URL` (strong password, not the local default), `POSTGRES_USER`,
  `POSTGRES_PASSWORD`, `POSTGRES_DB`.
- API: `API_PORT`, `API_PREFIX=api`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (long random
  strings, different from each other), `CORS_ORIGIN=https://<domain>`.
- Web: `NEXT_PUBLIC_SITE_URL=https://<domain>`, `API_PROXY_TARGET=http://api:3001`.
- Email: `RESEND_API_KEY`, `MAIL_FROM`, `ACADEMY_INBOX`.
- Frontend mock flag: **never** set `NEXT_PUBLIC_API_MOCKING` in staging or production (it must be
  unset or `disabled` at build time; the value is baked into the Next build).

## First deploy (T5.14)

1. Provision the VPS, point `<domain>` DNS at it, and install Docker with Compose.
2. Clone the repo to `/srv/aa-ams/app`, check out the release commit, and create `/srv/aa-ams/.env`
   with the production values above.
3. Build and start the stack:
   ```bash
   cd /srv/aa-ams/app
   docker compose -f docker-compose.prod.yml build
   docker compose -f docker-compose.prod.yml up -d
   ```
4. Run database migrations (from the API image):
   ```bash
   docker compose -f docker-compose.prod.yml run --rm api pnpm prisma migrate deploy
   ```
   Do not run dev seeds on staging or production; create the first Admin account through the
   documented bootstrap step for the backend.
5. Check health and TLS:
   ```bash
   curl -fsS https://<domain>/api/health
   curl -fsSI https://<domain>/en | head
   docker compose -f docker-compose.prod.yml ps
   ```
6. Run the smoke path on staging: open Home, Catalog, a Course detail, enroll as a guest, confirm
   the email arrives through Resend, sign in as Admin, open Registrations. Then tick or log items in
   the acceptance gate below.

CI (`.github/workflows/ci.yml`) must be green before a release commit is promoted. Local
`next build` may hit the Turbopack local-loopback EPERM error on macOS; rely on CI (and the server
build) for build verification.

## Update / deploy a new release

1. Confirm CI is green on the commit and CI built the images.
2. Back up the database first (see below).
3. Pull the new commit and rebuild/restart only what changed:
   ```bash
   cd /srv/aa-ams/app
   git fetch && git checkout <release-commit>
   docker compose -f docker-compose.prod.yml build web api
   docker compose -f docker-compose.prod.yml up -d --remove-orphans
   docker compose -f docker-compose.prod.yml run --rm api pnpm prisma migrate deploy
   ```
4. Run the smoke path again. If it fails, roll back (below).

## Restart, stop and inspect

```bash
cd /srv/aa-ams/app
docker compose -f docker-compose.prod.yml restart              # all services (no rebuild)
docker compose -f docker-compose.prod.yml restart web          # one service
docker compose -f docker-compose.prod.yml up -d                # reconcile after config change
docker compose -f docker-compose.prod.yml stop                 # keep containers
docker compose -f docker-compose.prod.yml down                 # stop and remove containers (volumes kept)
docker compose -f docker-compose.prod.yml ps                   # status and health
docker compose -f docker-compose.prod.yml logs -f --tail=200 web api caddy
```

`down -v` deletes the database volume. Never run it on staging or production.

A full host reboot should bring the stack back because every service uses `restart: unless-stopped`
in production. Verify with `ps` and the `/api/health` check after a reboot.

## Database backup and restore

### Nightly backup

A host cron job runs around 02:00 Asia/Phnom_Penh and writes a compressed dump, then copies it off
the server (object storage or a second host; destination to confirm in T5.14):

```bash
#!/usr/bin/env bash
set -euo pipefail
cd /srv/aa-ams/app
STAMP="$(date +%F-%H%M)"
mkdir -p /srv/aa-ams/backups
docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc \
  | gzip > "/srv/aa-ams/backups/aa-ams-$STAMP.dump.gz"
# Copy off the server (provider command to confirm):
<offsite-copy-command> "/srv/aa-ams/backups/aa-ams-$STAMP.dump.gz" "<destination>"
find /srv/aa-ams/backups -name 'aa-ams-*.dump.gz' -mtime +14 -delete
```

Alert if the cron job fails (cron mail or the provider's cron monitor). Kept: 14 days locally and
whatever retention the off-site destination provides.

### Restore drill (one required before sign-off)

Restore into a scratch database first; only restore over production as a last resort.

1. Download the newest off-site dump to the server and check its size and timestamp.
2. Create a scratch database and load the dump:
   ```bash
   cd /srv/aa-ams/app
   docker compose -f docker-compose.prod.yml exec -T postgres \
     createdb -U "$POSTGRES_USER" aa_ams_restore_test
   gunzip -c /srv/aa-ams/backups/<dump>.dump.gz \
     | docker compose -f docker-compose.prod.yml exec -T postgres \
       pg_restore -U "$POSTGRES_USER" -d aa_ams_restore_test --no-owner
   ```
3. Spot-check row counts and a known record (for example the latest `Enrollment` reference and an
   `AdminUser` by email) in the scratch database, then drop the scratch database.
4. Record the date, dump filename, who ran it and the result in the log below.

### Restore production from a backup

1. Put the site in maintenance or stop `web`/`api` so no writes arrive while restoring:
   ```bash
   docker compose -f docker-compose.prod.yml stop web api
   ```
2. Take a fresh safety dump of the current database first.
3. Restore into a fresh database (drop and recreate, or restore to a new name and switch
   `DATABASE_URL`), then run `pnpm prisma migrate deploy` to confirm the schema matches the release:
   ```bash
   docker compose -f docker-compose.prod.yml exec -T postgres \
     dropdb -U "$POSTGRES_USER" --if-exists aa_ams
   docker compose -f docker-compose.prod.yml exec -T postgres \
     createdb -U "$POSTGRES_USER" aa_ams
   gunzip -c /srv/aa-ams/backups/<dump>.dump.gz \
     | docker compose -f docker-compose.prod.yml exec -T postgres \
       pg_restore -U "$POSTGRES_USER" -d aa_ams --no-owner
   ```
4. Start the services and run the smoke path, including signing in as Admin and checking the most
   recent registration.

### Restore log

| Date       | Dump            | Environment | Result | Run by |
| ---------- | --------------- | ----------- | ------ | ------ |
| _pending_  | _T5.14 drill_   | staging     | -      | -      |

## Rollback

- **App rollback:** check out the previous release commit, rebuild `web` and `api`, `up -d`. If a
  release included a destructive migration, restore the pre-release backup instead; prefer
  additive migrations so rollback stays simple.
- **Config rollback:** keep the previous `.env` in the deploy user's password manager; restart the
  affected service after restoring it.

## Payments (Phase 2)

**Draft (P2.6-07).** Nothing here is tested. The payment backend does not exist yet, so confirm each
step on staging (P2.6-06) and fill in the `<placeholders>`.

Never mark a payment as paid in the database by hand. An order is confirmed by the backend after it
checks with Bakong, or by the Accountant on the Payments page.

### Bakong is down, or KHQR payments do not confirm

1. Check the API logs for Bakong errors: `docker compose -f docker-compose.prod.yml logs --tail=500 api`.
   Check the Bakong status with `<provider contact>`.
2. Tell the Accountant. Ask payers who already paid not to pay again.
3. Bank transfer keeps working and does not need Bakong.
4. If it lasts, hide the payment pages: set `NEXT_PUBLIC_FEATURE_PAYMENTS=disabled`, rebuild `web` and
   restart it. The flag is read at build time, so a restart alone changes nothing. Open pay links stop
   working while it is off.
5. When Bakong is back, run `<status check for all open payments>`. Then the Accountant uploads the
   settlement report under Reconciliation for those days and works through every mismatch.

### Callbacks fail or arrive late

1. Look for rejected or failed callbacks in the API logs. A wrong signature can mean a changed key or a
   forged call. Do not switch the check off.
2. A missing callback does not lose the payment: the API also asks Bakong while the payer's page is open,
   and once more before the hold is released. Check that the job that releases holds is running:
   `<queue command>`.
3. Money that arrives after a hold ended shows as "Under review", and the released seat is not taken
   back. The Accountant approves or returns it.

### After restoring a backup

Payments made after the backup are missing, although the money was received.

1. Keep `web` and `api` stopped until the restore is done.
2. Turn the scheduled jobs on last, so they do not release seats or send emails from old data.
3. Upload the settlement report for the time since the backup. "Not in our records" lists the lost
   payments. Contact those payers before their seats go to someone else.
4. Check the newest `ENR-`, `PAY-` and `CERT-` numbers against sent emails, so none is given out twice.

## Support: online courses (Phase 3)

**Draft (P3.5-11).** Nothing here is tested. Video upload, playback and emails do not work yet, and
the backend does not exist. Check each step on staging.

Ask the student for the email of their account, the course name and what the screen says. Never ask
for a password.

### The video will not play

Until the video host is connected, the player says "Sample: no video yet." for every lesson.

1. If the page says "This lesson is locked", go to "A student lost access".
2. Ask the trainer whether the lesson is approved. New lessons stay hidden until then. In **Online
   courses**, **Edit** shows whether the video is "Processing" or "Upload failed".
3. Ask the student to try **Data saver**, another browser or device, and a better connection.
4. If it fails for everyone, ask the developer. Video host: `<provider contact>`.

### A student lost access

1. Ask which message the course shows.
2. The Administrator searches the student in **Course access** and checks **Status** and **Until**.
3. "Your access has ended" or "Your learning pass has ended": they buy or renew, or the
   Administrator chooses **Extend by 30 days**.
4. "Access removed. Contact the Academy": the Administrator checks the reason in the audit log. A
   course can be given again with **Give access**. The pass cannot.
5. "Your payment was refunded": ask the Accountant.
6. Nothing listed: check they signed in with the right account, then ask the developer.

### A student finished but has no certificate

1. Ask the student to open **Certificates** and read the progress list. Every lesson must be watched
   far enough, every module quiz passed and the final quiz passed.
2. If it waits for "Academic Team approval", the Administrator issues it under **Certificates**,
   **Ready to issue**.
3. If it is not there, search **Issued certificates**. It may be issued already, or revoked.
4. If all is passed and it is in neither list, ask the developer.

### A student paid but the course is not open

1. Ask the student not to pay again. Get the reference from **My payments** or their pay page.
2. The Accountant finds it on **Payments**.
   - Awaiting verification (bank transfer) or Under review: the Accountant checks the bank record.
   - Pending, although money left their account: see "Bakong is down" above.
   - Failed or Expired: the Accountant looks for the money, then tells the Administrator.
3. If it is Verified and the course is still locked, check they signed in with the account that
   paid, and ask the Administrator to check **Course access**. Then ask the developer.
4. Do not use **Give access** while the payment is open: it closes the pay link.

## Backend handoff notes (when T0.4/T5.2–T5.10 land)

- Publish `backend/openapi.json` from Swagger and run `cd frontend && pnpm api:types`.
- Mark endpoints `ready` in `docs/api-contract.md` and confirm the UI falls back from MSW mocks to
  the real API (mock flag off in production builds).
- Wire Resend in the API for the T5.9 templates and verify Mailpit locally, Resend on staging.
- Nightly backup cron and the restore drill belong to T5.14.

## Known issues and current limitations

- **Backend not implemented in this repo yet** (T0.4, T2.1–T2.3, T3.1–T3.3, T5.2–T5.10, T5.9).
  The frontend runs against MSW mocks until those endpoints are `ready`; `backend/openapi.json` is
  absent so `pnpm api:types` cannot run yet.
- **Course outline PDFs** (T3.5c) are placeholders until the Academy supplies files/URLs.
- **T5.13 quality pass:** checked at 375 and 1280 px in Chromium (no horizontal overflow, every
  form control labelled, all images have alt text) across the public and admin routes. Firefox and
  WebKit checks and Lighthouse runs on Home, Catalog and Course detail are still to do.
- **Next dev warning:** in development, Next 16 logs an "instant navigation" segment validation
  error on some routes; it is dev-only and has not been observed in production builds.
- **D13 contrast exception:** active navigation text keeps brand red as agreed in
  `docs/decisions/2026-12-16-D13-active-nav-brand-red.md`.
- **Phase 2+ screens** visible in the admin design references (Payments, Certificates, Settings)
  are intentionally not built in Phase 1; Users covers staff accounts with the same visual style.
- Local `next build` fails with a Turbopack loopback EPERM on this macOS machine; CI verifies
  builds until the VPS build confirms it too.

## Phase 1 acceptance gate (staging, T5.15/UAT)

Tick only after verifying on the staging URL. UAT sign-off stays unchecked until the Product Owner
confirms (T5.15).

- [ ] A visitor browses Home, About, Trainers, Catalog, Course detail, Events and Contact on desktop and mobile.
- [ ] A guest enrolls in a published course, sees an `ENR-` reference and receives a confirmation email.
- [ ] A signed-in student enrolls with their saved profile prefilled.
- [ ] A student links a past guest enrollment to their account after verification.
- [ ] An Admin or Coordinator creates a course or webinar, and the system generates a unique course code.
- [ ] An Admin finds any registration, student or course by code, ID, name or email, and exports registrations to CSV.
- [ ] Role tests pass: each role can do only what the permissions table allows.
- [ ] UAT signed off by the Product Owner (milestone M1). — **pending**
