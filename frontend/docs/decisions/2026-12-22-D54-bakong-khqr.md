# D54 Course payments use Bakong KHQR and confirm themselves

- Date: 2026-12-22
- Status: accepted for KHQR and automatic confirmation; cards and bank transfer still open
- Decided by: Saifudine

## Question

How do students pay for courses, and who confirms the payment?

## Decision

Students pay by scanning a Bakong KHQR code. The registration confirms automatically once the payment is verified. Staff do not check payments by hand.

## Reason

Staff should not have to compare payments and press Confirm.

## Consequences

- The backend verifies each payment with Bakong before it marks the payment as paid. The browser and a student's screenshot never confirm one.
- An amount or currency mismatch goes to `under_review` for Finance.
- The backend must check Bakong's sandbox, verification API, refund options and fees (P2.0-05).
- Still open: cards, and manual bank transfer as a fallback (P2.3-08).
- This was numbered D13 in the Phase 2 plan, a number already used for the navigation color.
