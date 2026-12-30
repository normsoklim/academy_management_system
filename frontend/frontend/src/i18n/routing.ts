import { defineRouting } from "next-intl/routing";

// D7: English at launch, Khmer ready. Khmer is switched off for now: put "km" back in `locales` to
// show it again. Until then the switcher hides itself and /km links go to the English page (proxy.ts).
export const routing = defineRouting({
  locales: ["en"],
  defaultLocale: "en",
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
