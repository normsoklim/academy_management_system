import type { AdminInquiry } from "@/lib/api/client";

// T5.8b mock inquiries. Fake senders, @example.com emails and 012-000-xxx phones only.
export const seedAdminInquiries: AdminInquiry[] = [
  {
    id: "INQ-2026-00006",
    name: "CHEA Ratanak",
    email: "ratanak.chea@example.com",
    phone: "012-000-204",
    topic: "corporate",
    message:
      "We would like to arrange an in-house AI workflow workshop for 18 finance and operations staff in late January.\n\nCould you share available dates and a course outline we can review with our management team?",
    locale: "en",
    status: "open",
    createdAt: "2026-12-18T09:15:00+07:00",
    updatedAt: "2026-12-18T09:15:00+07:00",
    closedAt: null,
  },
  {
    id: "INQ-2026-00005",
    name: "VONG Sokunthea",
    email: "sokunthea.vong@example.com",
    phone: "",
    topic: "training",
    message:
      "Does the Preliminary Part 1 Tax Compliance course cover monthly VAT filing changes for small service businesses?",
    locale: "en",
    status: "open",
    createdAt: "2026-12-17T16:40:00+07:00",
    updatedAt: "2026-12-17T16:40:00+07:00",
    closedAt: null,
  },
  {
    id: "INQ-2026-00004",
    name: "KONG Pisey",
    email: "pisey.kong@example.com",
    phone: "012-000-219",
    topic: "membership",
    message:
      "Our startup team of five wants to join the Academy membership when it opens. Please let us know when membership applications begin.",
    locale: "km",
    status: "open",
    createdAt: "2026-12-16T11:05:00+07:00",
    updatedAt: "2026-12-16T11:05:00+07:00",
    closedAt: null,
  },
  {
    id: "INQ-2026-00003",
    name: "NEM Dara",
    email: "dara.nem@example.com",
    phone: "012-000-228",
    topic: "events",
    message:
      "Is there a limit on how many colleagues from one company can attend the Labour Law Compliance breakfast talk?",
    locale: "en",
    status: "closed",
    createdAt: "2026-12-14T14:20:00+07:00",
    updatedAt: "2026-12-15T10:10:00+07:00",
    closedAt: "2026-12-15T10:10:00+07:00",
  },
  {
    id: "INQ-2026-00002",
    name: "PRUM Monika",
    email: "monika.prum@example.com",
    phone: "012-000-235",
    topic: "training",
    message:
      "I enrolled as a guest last month using my work email and now created a student account. How can I link my past registration?",
    locale: "en",
    status: "closed",
    createdAt: "2026-12-10T08:50:00+07:00",
    updatedAt: "2026-12-10T15:30:00+07:00",
    closedAt: "2026-12-10T15:30:00+07:00",
  },
  {
    id: "INQ-2026-00001",
    name: "LY Borey",
    email: "borey.ly@example.com",
    phone: "",
    topic: "other",
    message:
      "Could you confirm your Saturday reception hours for picking up printed course brochures?",
    locale: "km",
    status: "closed",
    createdAt: "2026-12-04T17:10:00+07:00",
    updatedAt: "2026-12-05T09:00:00+07:00",
    closedAt: "2026-12-05T09:00:00+07:00",
  },
];
