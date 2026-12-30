import { useTranslations } from "next-intl";

import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { controlClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { ADMIN_PANEL } from "../../components/AdminPage";
import type { CourseRules } from "../api";
import { passCounts, type Draft } from "./draft";

export function CompletionTab({
  draft,
  readOnly,
  onChange,
}: {
  draft: Draft;
  readOnly: boolean;
  onChange: (draft: Draft) => void;
}) {
  const t = useTranslations("Admin.courseEditor.completion");
  const { rules } = draft;
  const patch = (change: Partial<CourseRules>) =>
    onChange({ ...draft, rules: { ...rules, ...change } });
  const counts = passCounts(draft);
  const modules = counts.filter((c) => !c.final);
  const final = counts.find((c) => c.final);
  const [first] = modules;
  const oneSentence = first && final && modules.every((c) => c.total === first.total);
  const select = cn(controlClass, "h-[50px]");

  return (
    <section className={cn(ADMIN_PANEL, "max-w-3xl rounded-[20px] p-4 sm:p-7")}>
      <h2 className="text-[22px] font-bold">{t("title")}</h2>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <FormField id="rule-watched" label={t("watched")}>
          <select
            id="rule-watched"
            className={select}
            disabled={readOnly}
            value={rules.watchedPercent}
            onChange={(e) =>
              patch({ watchedPercent: Number(e.target.value) as CourseRules["watchedPercent"] })
            }
          >
            {[80, 90, 100].map((n) => (
              <option key={n} value={n}>
                {t("watchedOption", { percent: n })}
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="rule-pass" label={t("pass")}>
          <select
            id="rule-pass"
            className={select}
            disabled={readOnly}
            value={rules.passPercent}
            onChange={(e) =>
              patch({ passPercent: Number(e.target.value) as CourseRules["passPercent"] })
            }
          >
            {[60, 70, 80].map((n) => (
              <option key={n} value={n}>
                {n}%
              </option>
            ))}
          </select>
        </FormField>
        <FormField id="rule-tries" label={t("tries")}>
          <select
            id="rule-tries"
            className={select}
            disabled={readOnly}
            value={rules.triesPerDay ?? ""}
            onChange={(e) =>
              patch({
                triesPerDay: (Number(e.target.value) || null) as CourseRules["triesPerDay"],
              })
            }
          >
            <option value="1">1</option>
            <option value="3">3</option>
            <option value="">{t("noLimit")}</option>
          </select>
        </FormField>
        <FormField id="rule-minutes" label={t("minutes")} hint={t("minutesHint")}>
          <select
            id="rule-minutes"
            aria-describedby="rule-minutes-hint"
            className={select}
            disabled={readOnly}
            value={rules.quizMinutes ?? ""}
            onChange={(e) =>
              patch({
                quizMinutes: (Number(e.target.value) || null) as CourseRules["quizMinutes"],
              })
            }
          >
            {[10, 20, 30].map((n) => (
              <option key={n} value={n}>
                {t("minutesOption", { count: n })}
              </option>
            ))}
            <option value="">{t("noLimit")}</option>
          </select>
        </FormField>
      </div>
      {oneSentence ? (
        <p className="mt-5">
          {t("sentence", {
            percent: rules.passPercent,
            need: first.need,
            total: first.total,
            finalNeed: final.need,
            finalTotal: final.total,
          })}
        </p>
      ) : (
        <>
          <p className="mt-5">{t("listIntro", { percent: rules.passPercent })}</p>
          <ul className="mt-2 list-disc pl-5">
            {counts.map((c) => (
              <li key={c.id}>{t("listItem", { title: c.title, need: c.need, total: c.total })}</li>
            ))}
          </ul>
        </>
      )}
      <label className="mt-4 flex min-h-12 cursor-pointer items-center gap-3">
        <Checkbox
          className="size-[22px]"
          checked={rules.approveCertificates}
          disabled={readOnly}
          onChange={(e) => patch({ approveCertificates: e.target.checked })}
        />
        {t("approve")}
      </label>
    </section>
  );
}
