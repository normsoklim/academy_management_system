import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import * as rootParams from "next/root-params";

import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  if (!locale) {
    const paramValue = await rootParams.locale();
    if (hasLocale(routing.locales, paramValue)) {
      locale = paramValue;
    } else if (paramValue === undefined) {
      // Routes outside [locale] (the /dev pages) have no locale segment: use the default.
      locale = routing.defaultLocale;
    } else {
      notFound();
    }
  }

  return {
    locale,
    // Event and course times are Cambodia time; fixes server/client formatting to the same zone.
    timeZone: "Asia/Phnom_Penh",
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
