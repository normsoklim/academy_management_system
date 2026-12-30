"use client";

import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

export default function CoursesError({ retry }: { error: Error; retry: () => void }) {
  const t = useTranslations("Catalog");
  return (
    <div role="alert" className="container-site py-24">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-[18px] border border-dashed border-[#DDD8D0] bg-card p-12 text-center">
        <h1 className="text-xl font-bold">{t("errorTitle")}</h1>
        <p className="text-muted-foreground">{t("errorText")}</p>
        <Button onClick={retry}>{t("retry")}</Button>
      </div>
    </div>
  );
}
