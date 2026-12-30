"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

// Any page under a locale that fails to render and has no closer error page.
export default function LocaleError({ retry }: { error: Error; retry: () => void }) {
  const t = useTranslations("PageError");
  return (
    <div role="alert" className="container-site py-24">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-[18px] border border-dashed border-border bg-card p-12 text-center">
        <h1 className="text-xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("text")}</p>
        <Button onClick={retry}>{t("retry")}</Button>
      </div>
    </div>
  );
}
