# D14 Self-hosted PostgreSQL, no Supabase or Neon

- Date: 2026-12-17
- Status: accepted
- Decided by: Saifudine

## Question

Use a hosted PostgreSQL service (Supabase, Neon) or run PostgreSQL ourselves?

## Decision

Run PostgreSQL 16 ourselves. No Supabase, Neon or other hosted database.

- Local development: the `postgres` service in `docker-compose.yml`, `DATABASE_URL` from `.env.example` (`localhost:5432`).
- Staging and production: PostgreSQL 16 in Docker Compose on the project VPS (see Hosting in `CLAUDE.md`).

## Reason

One stack everywhere, data stays on our own server, and no extra service accounts or costs.

## Consequences

- The backend (built in a separate repo until it is merged) must connect only through `DATABASE_URL` and must not use Supabase or Neon client libraries, auth or storage features.
- Backups, upgrades and monitoring of the database are our job: add them to `docs/runbook.md` before the staging deploy (T5.14).
