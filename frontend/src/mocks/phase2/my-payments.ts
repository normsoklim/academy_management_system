import { delay, http, HttpResponse, type RequestHandler } from "msw";

import type { MyPayment } from "@/features/account/payments";
import { PAYMENT_TYPES } from "@/lib/api/phase2";

import { checkOrder } from "./checkout";
import { oneAtATime, ordersStore, paymentsStore } from "./checkout-store";
import { pageOf, requirePermission } from "./store";

export const myPaymentsHandlers: RequestHandler[] = [
  http.get("/api/v1/payments", async ({ request, cookies }) => {
    const me = await requirePermission(cookies, "own.records");
    if (me instanceof Response) return me;
    await delay(300);
    // Settle codes that were paid or ran out since the last look.
    for (const order of await ordersStore.read())
      if (order.payer.email === me.email && !order.closed)
        await oneAtATime(() => checkOrder(order));

    const orders = await ordersStore.read();
    const now = Date.now();
    const saved = (await paymentsStore.read())
      .filter((p) => p.payerEmail === me.email)
      .map((p): MyPayment => {
        // Only the newest attempt of an order that can still be paid gets the link.
        const order = orders.find((o) => o.paymentIds.at(-1) === p.id);
        const open = order && !order.closed && Date.parse(order.payBy) > now;
        return {
          id: p.id,
          type: p.type,
          reference: p.reference,
          title: p.title,
          method: p.method,
          status: p.status,
          amountCents: p.amountCents,
          refundedCents: p.refundedCents,
          currency: "USD",
          createdAt: p.createdAt,
          paidAt: p.paidAt,
          payToken:
            open && (p.status === "pending" || p.status === "expired") ? order.payToken : null,
          documents: p.documents,
        };
      });
    const params = new URL(request.url).searchParams;
    const type = params.get("type");
    const payments = saved
      .filter((p) => !(PAYMENT_TYPES as readonly string[]).includes(type ?? "") || p.type === type)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const { items, ...page } = pageOf(payments, params);
    return HttpResponse.json({ payments: items, ...page });
  }),
];
