import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

// Shown inside the site layout for unknown URLs (via [...rest]) and any notFound() call.
export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <section className="container-site flex flex-1 flex-col items-start justify-center py-24">
      <p className="eyebrow text-brand-deep">404</p>
      <h1 className="mt-4 text-title">{t("title")}</h1>
      <p className="mt-5 max-w-xl leading-relaxed text-muted-foreground">{t("text")}</p>
      <div className="mt-9 flex flex-wrap gap-3">
        <Button asChild size="lg">
          <Link href="/">{t("home")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/courses">{t("courses")}</Link>
        </Button>
      </div>
    </section>
  );
}
