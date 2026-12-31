# AGENT.md: How Claude works on A&A-AMS

Rules for the main Claude Code session and its subagents.

## Models

| Agent | Model | Job |
|---|---|---|
| **Main session** | Opus 5.6 (`opus`) | Plans, builds, integrates, runs checks, commits, writes progress |
| **advisor** | Opus 5.6 (`opus`) | Independent second opinion with a fresh context. Read-only. |
| **coder** | Sonnet 5.6 (`sonnet`) | Builds one clearly defined piece of a task |
| **explorer** | Haiku 5.5 (`haiku`) | Read-only lookups across many files |

Definitions live in `.claude/agents/`. They use model aliases, so only this table needs a new version number when models change.

## When to delegate

The main session does the work itself by default. Delegate only when it clearly helps:

- **explorer:** a lookup that would pull many files into the main context.
- **coder:** two or more independent pieces that can be built in parallel once the approach is clear.
- **advisor:**
  - before changing the data model, API contract, auth, roles or permissions, course code or ID generation
  - before merging auth, enrollment, permissions or other security-related code
  - always, before merging payments, pricing, discounts, entitlements (membership, learning pass and course access), quiz grading or certificates, including their mocks and contract entries
  - a bug that two attempts have not fixed
  - the user asks for a second opinion

When delegating:

- At most 4 subagents at once.
- Give each coder its own list of files; two coders never share a file. The main session edits shared files (`messages/*.json`, `lib/api/client.ts`, layout files, `package.json`).
- Only the main session commits, pushes, installs packages, or edits `PLAN.md`, `AGENT.md`, `CLAUDE.md` and `docs/api-contract.md`.

## Checkpoints

Work on one task at a time. Before starting the next, commit, tick the task in `PLAN.md` if it is a Phase 1 task, and add a `docs/progress.md` entry. If a task will clearly take more than one session, split it first.

If the user says "wrap up", "stop" or "save progress", or a usage limit warning appears:

1. Start no new work or subagents. Finish or revert the current edit so the code builds.
2. Run `pnpm lint` and `pnpm typecheck`. Note any failure that has no quick fix.
3. Commit on the feature branch, with the `wip:` prefix if the task is not done.
4. Add the handoff entry, then tell the user: done, in progress, next step, blockers, branch name.

### Handoff entry template (`docs/progress.md`)

```markdown
## YYYY-MM-DD HH:MM | <task ID> <task name> | <done / in progress / blocked>
- Branch: feat/...
- Done: ...
- Not done: ...
- Next step: (the exact first action for the next session)
- Files touched: ...
- Checks: lint ✓/✗, typecheck ✓/✗, tests ✓/✗
- Blockers / questions: ...
- Requests for backend: ...
```

## Hard rules

- Phase 1 and Phase 2 scope, plus the Phase 3 screens named in D58, D59 and D60 and the KPI dashboard of Phase 4 (D63). Anything listed under "Do not build" in `CLAUDE.md` gets a question, not code. Phase 2 work stays behind its feature flag.
- `docs/api-contract.md` is the source of truth. If the frontend needs a change, propose it in `docs/progress.md` under "Requests for backend"; do not invent fields.
- Do not edit `backend/` unless the user explicitly asks.
- No secrets, real personal data or real contact details in code, seeds, tests or commits.
- Ask the user before: adding a dependency, changing a decision in `docs/decisions/`, deleting files, or anything that rewrites git history.
