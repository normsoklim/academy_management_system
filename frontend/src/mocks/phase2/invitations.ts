import { delay, http, HttpResponse } from "msw";

import type { TrainerAccount } from "@/features/admin/trainers/access-api";
import { inviteSchema, type InviteInput } from "@/features/admin/trainers/access-schema";
import { registerRequestSchema } from "@/features/auth/schema";

import { fetchStaffAccounts, invalid, STAFF_STORE } from "../session";
import { changeStore } from "../shared-read";
import { readTrainers } from "../trainers-store";
import { mockStore, problem, recordAudit, requirePermission } from "./store";

// Trainer invitations (P2.1-08). Mock mode sends no email, so the link is predictable here only:
//   /en/accept-invitation?token=demo-TRN-2026-00002
// The real API uses a random one-time token, stored as a hash (see the contract).
// Also: rate@example.com and the token "rate" answer 429, @fail.example.com answers 500.
// Seeded: TRN-2026-00001 has an account, 00002 an open invitation, 00004 an expired one.

/** `invitedAt: null` is "yesterday", so the seeded open invitation never goes stale. */
type Invitation = { email: string; invitedAt: string | null };

export const invitationStore = mockStore<Record<string, Invitation>>("trainer-invitations", {
  "TRN-2026-00002": { email: "chan.rithy@example.com", invitedAt: null },
  "TRN-2026-00004": { email: "sok.vannak@example.com", invitedAt: "2026-11-28T08:58:00+07:00" },
});

const DAY = 86_400_000;
const times = ({ invitedAt }: Invitation) => {
  const sent = invitedAt ? Date.parse(invitedAt) : Date.now() - DAY;
  return {
    invitedAt: new Date(sent).toISOString(),
    expiresAt: new Date(sent + 7 * DAY).toISOString(),
  };
};

// The mocks link a login to a TRN- profile by name, as phase2/trainer.ts does.
export const findTrainerAccount = async (name: string) =>
  (await fetchStaffAccounts()).find((a) => a.role === "trainer" && a.name === name);

export async function cancelInvitation(trainerId: string) {
  const { [trainerId]: found, ...rest } = await invitationStore.read();
  if (found) await invitationStore.write(rest);
}

const activeTrainers = async () => (await readTrainers()).filter((t) => !t.deleted);

export const invitationsHandlers = [
  http.get("/api/v1/trainer-accounts", async ({ cookies }) => {
    const me = await requirePermission(cookies, "accounts.manage");
    if (me instanceof Response) return me;
    await delay(250);
    const [trainers, staff, invitations] = await Promise.all([
      activeTrainers(),
      fetchStaffAccounts(),
      invitationStore.read(),
    ]);
    const accounts: TrainerAccount[] = trainers
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ id, name }) => {
        const none = { trainerId: id, name, email: null, invitedAt: null, expiresAt: null };
        const account = staff.find((a) => a.role === "trainer" && a.name === name);
        if (account) return { ...none, status: "active", email: account.email };
        const invitation = invitations[id];
        if (!invitation) return { ...none, status: "none" };
        return { ...none, status: "invited", email: invitation.email, ...times(invitation) };
      });
    return HttpResponse.json({ accounts });
  }),
  http.post("/api/v1/trainers/:id/invitation", async ({ params, request, cookies }) => {
    const me = await requirePermission(cookies, "accounts.manage");
    if (me instanceof Response) return me;
    const bad = await invalid(inviteSchema, request.clone());
    if (bad) return bad;
    const email = ((await request.json()) as InviteInput).email.trim().toLowerCase();
    await delay(500);
    const trainer = (await activeTrainers()).find((t) => t.id === params.id);
    if (!trainer) return problem(404, "trainer_not_found");
    if (await findTrainerAccount(trainer.name)) return problem(409, "already_active");
    if (email === "rate@example.com") return problem(429, "too_many_requests");
    if (email.endsWith("@fail.example.com")) return problem(500, "server_error");
    const staff = await fetchStaffAccounts();
    if (email === "student@example.com" || staff.some((a) => a.email === email))
      return problem(409, "email_taken");
    await invitationStore.write({
      ...(await invitationStore.read()),
      [trainer.id]: { email, invitedAt: new Date().toISOString() },
    });
    await recordAudit(me, {
      action: "trainer.invited",
      objectType: "trainer",
      objectId: trainer.id,
    });
    return new HttpResponse(null, { status: 202 });
  }),
  http.post("/api/v1/auth/accept-invitation", async ({ request }) => {
    const bad = await invalid(registerRequestSchema.pick({ password: true }), request.clone());
    if (bad) return bad;
    const { token, password } = (await request.json()) as { token?: string; password: string };
    await delay(500);
    if (token === "rate") return problem(429, "too_many_requests");
    const id = token?.startsWith("demo-") ? token.slice(5) : "";
    const invitation = (await invitationStore.read())[id];
    const trainer = (await activeTrainers()).find((t) => t.id === id);
    if (
      !invitation ||
      !trainer ||
      Date.parse(times(invitation).expiresAt) <= Date.now() ||
      (await findTrainerAccount(trainer.name))
    )
      return problem(400, "token_invalid");
    const response = await changeStore(STAFF_STORE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: invitation.email,
        role: "trainer",
        name: trainer.name,
        password,
      }),
    });
    if (response.status === 409) return problem(409, "email_taken");
    if (!response.ok) return problem(500, "server_error");
    const { user } = (await response.json()) as { user: { id: string } };
    await cancelInvitation(id);
    await recordAudit(
      { id: user.id, name: trainer.name, role: "trainer" },
      { action: "trainer.invitation_accepted", objectType: "trainer", objectId: id },
    );
    return new HttpResponse(null, { status: 200 });
  }),
];
