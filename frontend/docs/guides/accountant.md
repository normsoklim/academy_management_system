# Guide for the Accountant

**Draft (P2.6-07).** Written from the screens on sample data. Check it again on staging before training.

You log in at the normal login page and land on **Payments**. You see only Payments, Reconciliation and the finance report. The Administrator can open the same pages but cannot verify, reject or refund.

## Every day: check the verification queue

KHQR payments confirm by themselves. You check bank transfers, and any payment marked **Under review**, such as one with a different amount.

1. Open **Payments**. The **Verification queue** shows what is waiting.
2. Open the proof image, then find the same money in the bank record. The proof image alone is never enough.
3. If the reference and the amount match, choose **Mark verified**. This confirms the seat and cannot be undone.
4. If they do not match, choose **Reject** and write a reason. The payer gets this reason by email, and the seat is released. If you sent money back, add the bank reference.

The seat stays held until you decide, so check the queue at least once a day.

## Make a refund

1. Find the payment by its `ENR-` reference or the payer's name, and open it.
2. Choose **Refund**. The form shows the most you can refund and what the refund policy gives.
3. Write the reason and choose the method. For **Manual transfer**, send the money first and enter its transfer reference.
4. Choose **Make refund**. This cannot be undone.

A full refund cancels the enrollment. For a group, a partial refund asks which people to cancel. Payments marked as due a refund, for example after a batch is cancelled, need this same step.

## Every week: reconcile

1. Open **Reconciliation** and choose **Upload report**.
2. Add the settlement report as a CSV file (at most 5 MB) with the columns `provider_reference`, `amount`, `currency` and `date`, and enter its period.
3. Go through each mismatch. Fix the payment first if needed, then choose **Resolve** and write what you checked. Resolving only saves a note. It never changes a payment.

## Reports

**Finance report** shows gross revenue, refunds, net revenue and discounts by period, course and method. Net is gross minus refunds.

## When something looks wrong

- **A payer says they paid, but the order is open or closed:** ask them not to pay again. Look for the money in the bank or Bakong record, then tell the Administrator.
- **Several KHQR payments stay unconfirmed:** tell the Administrator at once. See "Payments" in `docs/runbook.md`.
