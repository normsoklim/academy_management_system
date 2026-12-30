# D21 Groups of 2 to 19 pay straight away (part of D21)

- Date: 2026-12-23
- Status: accepted
- Decided by: Saifudine

## Question

Must an Administrator approve a group registration before the organizer pays?

## Decision

No, not for groups of 2 to 19. They pay straight away, as single students do. The server checks the batch, the attendees and the free seats, holds the seats and returns the pay link at once. Groups of 20 or more still ask for a quote.

## Reason

- Single students pay straight away, so groups were slower for no clear reason.
- There is one Administrator account, and every group had to wait for it.
- The server can refuse people who are already enrolled, and batches without enough seats, before any money moves.

## Consequences

- The status `pending_approval` and the approve endpoint are gone. An Administrator can still decline a quote request.
- The hold follows the single-student rule: 30 minutes, or 48 hours after choosing bank transfer (proposed, D31).
- Anyone can hold up to 19 seats for a short time without paying, so the backend must rate limit this endpoint.
- A wrong attendee is now corrected after payment, by cancelling that seat and making a partial refund.
- Still open in D21: the discount tiers, and how a price for 20 or more is agreed.
