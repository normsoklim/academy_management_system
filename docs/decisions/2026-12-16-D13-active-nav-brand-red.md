# D13 Active navigation text uses brand red

- Date: 2026-12-16
- Status: accepted
- Decided by: Saifudine (frontend)

## Question

The current menu item (desktop pill, open dropdown trigger, mobile menu link, current language) uses brand red #e93d36 on white or #f1f5f1. That is 4.05:1 and 3.7:1, below the 4.5:1 AA rule in `CLAUDE.md` for normal-size text. Keep the prototype's brand red, or switch to deep red #b63433 (5.95:1)?

## Decision

Keep brand red (`text-brand`) for active navigation text, as in the prototype.

## Reason

It matches the prototype, which is the design source. On desktop the active item also sits in a white pill, and every active link carries `aria-current` for screen readers.

## Consequences

- Accessibility reviews should not flag this as a new finding; it is a known exception.
- All other text keeps AA contrast (focus rings, footer, red band text were fixed on 2026-12-16).
- Revisit if the Academy needs a formal WCAG AA audit: switching back is one class (`text-brand-deep`) in `MainNav.tsx`, `MobileNav.tsx` and `LocaleSwitcher.tsx`.
