import { useLocale, useTranslations } from "next-intl";

import type { OnlineQuiz } from "./api";

/** 408 becomes "6:48", and 3700 becomes "1:01:40". */
export function clock(seconds: number) {
  const s = Math.floor(seconds);
  const pad = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(s / 60) % 60;
  const hours = Math.floor(s / 3600);
  return hours ? `${hours}:${pad(minutes)}:${pad(s % 60)}` : `${minutes}:${pad(s % 60)}`;
}

/** "14 Jan 2027": day first, as in the LMS design. */
export function useShortDate() {
  const locale = useLocale();
  const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Phnom_Penh",
  });
  return (iso: string) => format.format(new Date(iso));
}

/** "2 December 2026", as on the certificate. */
export function useLongDate() {
  const locale = useLocale();
  const format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Phnom_Penh",
  });
  return (iso: string) => format.format(new Date(iso));
}

/** 8160 seconds as hours and minutes, for "2 h 16 min". */
export function hoursMinutes(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

/** "A, B and C". Browsers have no Khmer list words and would write the English "and". */
export function listOf(items: string[], locale: string) {
  // en-GB: no comma before "and", as in the design.
  if (locale !== "km") return new Intl.ListFormat("en-GB").format(items);
  return [items.slice(0, -1).join(", "), ...items.slice(-1)].filter(Boolean).join(" និង ");
}

/** 8160 seconds as "2 h 16 min". */
export function useLength() {
  const t = useTranslations("Learn.library");
  return (seconds: number) => {
    const { hours, minutes } = hoursMinutes(seconds);
    return t(hours ? "hoursMinutes" : "minutes", { hours, minutes });
  };
}

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  trailingZeroDisplay: "stripIfInteger",
});
/** "$22", and "$19.80" when there are cents. */
export const price = (cents: number) => dollars.format(cents / 100);

/** Today's try: the open one, else the last one handed in. 0 when none was made today or there is no limit. */
export const tryNumber = (quiz: Pick<OnlineQuiz, "attempt" | "triesPerDay" | "triesLeft">) =>
  quiz.triesPerDay === null || quiz.triesLeft === null
    ? 0
    : quiz.triesPerDay - quiz.triesLeft + (quiz.attempt ? 1 : 0);

export const FILE_FORMAT_NAMES = {
  pdf: "PDF",
  word: "Word",
  powerpoint: "PowerPoint",
  excel: "Excel",
};
export const fileSize = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.ceil(bytes / 1000)} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
