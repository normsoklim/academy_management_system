# D57 Staff roles: one Administrator, Trainer Management, Accountant, Trainer

- Date: 2026-12-22
- Status: accepted
- Decided by: Saifudine

## Question

Which staff roles does the system have, and what are they called?

## Decision

| Name on screen | Role in code and API | Replaces | Access |
|---|---|---|---|
| Administrator | `admin` | Admin and Super Admin | Everything both had. One account only |
| Trainer Management | `coordinator` | Training Coordinator | Same as before |
| Accountant | `finance` | Finance | Same as before |
| Trainer | `trainer` | Trainer | Same as before |

Client side: guests (no account), students (signed in) and members (students with an active membership).

## Reason

The Academy wants one person in charge and names that match its staff.

## Consequences

- Role names in code and the API do not change, so the backend only drops `super_admin`.
- Nobody can create a second Administrator or delete the only one. A server command creates the account and hands it over.
- The Administrator still only reads payments. Verifying transfers and refunds stays with the Accountant. This separates the screens but is not a full control: the Administrator creates Accountant accounts and sets their first password. Decide before payments go live whether Accountants are invited by email instead.
- If the Administrator is away, nobody else can publish courses, issue certificates or decline group quote requests.
- This changes the permissions proposed in D29. The rest of that table is still a proposal.
