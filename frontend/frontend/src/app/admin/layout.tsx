import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { AdminShell } from "@/features/admin/components/AdminShell";
import { SessionProvider } from "@/lib/auth/session";
import messages from "@/messages/en.json";

import { fontVariables } from "../fonts";
import "../globals.css";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

// T5.1: root layout for the English-only admin portal (outside the [locale] routes).
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Admin");
  const site = await getTranslations("Metadata");
  return {
    title: { default: t("metaTitle"), template: `%s | ${t("metaTitle")} | ${site("title")}` },
    description: t("metaDescription"),
    robots: { index: false, follow: false },
  };
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fontVariables} h-full`}>
      <body className="min-h-full">
        <NextIntlClientProvider locale="en" messages={messages} timeZone="Asia/Phnom_Penh">
          <SessionProvider>
            <AdminShell>{children}</AdminShell>
          </SessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
