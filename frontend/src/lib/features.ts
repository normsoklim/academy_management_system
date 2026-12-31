// P2.0-11: Phase 2 screens stay hidden until their flag is "enabled". Next.js inlines these at build
// time, so each variable is written out in full and a change needs a rebuild. A flag only hides
// screens; the API still decides access.
export const features = {
  /** All of P2.1: batches, sessions, rosters, trainer invitations and the trainer portal. */
  trainerPortal: process.env.NEXT_PUBLIC_FEATURE_TRAINER_PORTAL === "enabled",
  payments: process.env.NEXT_PUBLIC_FEATURE_PAYMENTS === "enabled",
  membership: process.env.NEXT_PUBLIC_FEATURE_MEMBERSHIP === "enabled",
  promotions: process.env.NEXT_PUBLIC_FEATURE_PROMOTIONS === "enabled",
  certificates: process.env.NEXT_PUBLIC_FEATURE_CERTIFICATES === "enabled",
  /** System settings and audit log. */
  system: process.env.NEXT_PUBLIC_FEATURE_SYSTEM === "enabled",
  /** Phase 3 (D58): online courses, learning pass, lesson player and quizzes. */
  lms: process.env.NEXT_PUBLIC_FEATURE_LMS === "enabled",
  /** Phase 4 (D63): the KPI dashboard of the Administrator. */
  kpi: process.env.NEXT_PUBLIC_FEATURE_KPI === "enabled",
  /**
   * The line "you agree to the Terms" on the forms. Off until the policy pages hold the approved
   * text: nobody can agree to a draft.
   */
  policies: process.env.NEXT_PUBLIC_FEATURE_POLICIES === "enabled",
};

export type Features = typeof features;
export type Feature = keyof Features;

/** Quotes, free courses and groups are paid on the checkout, so they need both flags. */
export const groupsOpen = features.promotions && features.payments;
