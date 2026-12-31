"use client";

import { EyeIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { UseFormGetValues } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AgendaSection,
  ModulesSection,
  ObjectivesSection,
  SkillsSection,
} from "@/features/catalog/components/CourseContentSections";

import { toContentRequest } from "./content";
import type { CourseFormInput } from "./schema";

/** The course page text as typed now, saved or not. */
export function CourseContentPreview({
  getValues,
}: {
  getValues: UseFormGetValues<CourseFormInput>;
}) {
  const t = useTranslations("Admin.courses.form.content");
  // Read when the dialog opens: the form cannot change behind it.
  const [values, setValues] = useState<CourseFormInput | null>(null);

  return (
    <Dialog open={values !== null} onOpenChange={(open) => setValues(open ? getValues() : null)}>
      <DialogTrigger asChild>
        <Button type="button" variant="secondary" className="self-start">
          <EyeIcon aria-hidden="true" />
          {t("preview")}
        </Button>
      </DialogTrigger>
      <DialogContent
        closeLabel={t("previewClose")}
        className="max-w-3xl grid-cols-[minmax(0,1fr)] break-words"
      >
        <DialogHeader>
          <DialogTitle>{t("previewTitle")}</DialogTitle>
          <DialogDescription>{t("previewText")}</DialogDescription>
        </DialogHeader>
        {values && <PreviewBody values={values} />}
      </DialogContent>
    </Dialog>
  );
}

function PreviewBody({ values }: { values: CourseFormInput }) {
  const t = useTranslations("Admin.courses.form.content");
  const content = toContentRequest(values);
  const titled = <T extends { title: string }>(items: T[]) =>
    items.filter((item) => item.title.trim());
  const objectives = titled(content.objectives);
  const outline = titled(content.outline);
  const agenda = titled(content.agenda);
  const empty = [objectives, content.skills, outline, agenda].every((list) => list.length === 0);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <p className="text-2xl font-extrabold tracking-tight">{values.title}</p>
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line">{values.summary}</p>
      </div>
      {empty ? (
        <p className="text-sm text-admin-muted">{t("previewEmpty")}</p>
      ) : (
        <div>
          <ObjectivesSection items={objectives} />
          <SkillsSection
            skills={content.skills}
            category={values.category}
            webinar={values.mode === "online_live"}
          />
          <ModulesSection
            outline={outline}
            certificate={values.certificate}
            category={values.category}
          />
          <AgendaSection agenda={agenda} />
        </div>
      )}
    </div>
  );
}
