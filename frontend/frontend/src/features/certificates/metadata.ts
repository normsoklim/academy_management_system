import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// The address can hold a token that leads to a person's name: keep it out of search engines,
// share cards and Referer headers.
export async function verifyMetadata(): Promise<Metadata> {
  const t = await getTranslations("Verify");
  return {
    title: t("title"),
    robots: { index: false, follow: false },
    referrer: "no-referrer",
    alternates: { canonical: null },
    openGraph: null,
    twitter: null,
  };
}
