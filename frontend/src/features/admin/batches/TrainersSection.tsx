"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { Button } from "@/components/admin/button";
import { getAdminTrainers, trainerName } from "@/lib/api/client";
import { cn } from "@/lib/utils";

import { ADMIN_BTN_OUTLINE } from "../components/AdminPage";
import { useLeaveGuard } from "../components/useLeaveGuard";
import { ControlField, controlClass } from "../courses/CourseParts";
import { useLoad } from "../payments/useLoad";
import { LoadError } from "../trainer-portal/shared";
import { setBatchTrainers, type AdminBatch } from "./api";
import { ALERT, PANEL, useFailureText, type Notice } from "./parts";

const MAX = 10;

export function TrainersSection({
  batch,
  locked,
  onSaved,
}: {
  batch: AdminBatch;
  locked: boolean;
  onSaved: (notice: Notice) => void;
}) {
  const t = useTranslations("Admin.batches.trainers");
  const tb = useTranslations("Admin.batches");
  const failureText = useFailureText();
  const all = useLoad("trainers", getAdminTrainers);
  const [list, setList] = useState(batch.trainers);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const addRef = useRef<HTMLSelectElement>(null);
  const dirty = list.map((tr) => tr.id).join() !== batch.trainers.map((tr) => tr.id).join();
  useLeaveGuard(dirty, tb("leave"));

  const change = (next: typeof list) => {
    setList(next);
    // The used button is gone or has moved, so focus goes to a control that stays.
    addRef.current?.focus();
  };

  async function save() {
    setSaving(true);
    setFailure(null);
    try {
      const { warnings } = await setBatchTrainers(
        batch.id,
        list.map((tr) => tr.id),
      );
      onSaved({ message: t("saved"), warnings });
    } catch (e) {
      setFailure(failureText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={PANEL}>
      <h2 className="text-lg font-bold">{t("title")}</h2>
      {list.length === 0 ? (
        <p className="mt-2 text-sm text-admin-muted">{tb("noTrainer")}</p>
      ) : (
        <ol className="mt-2">
          {list.map((trainer, i) => (
            <li
              key={trainer.id}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-admin-line py-2.5"
            >
              <span className="min-w-0 text-sm font-semibold break-words">
                {trainer.name}
                {i === 0 ? (
                  <span className="ml-2 text-[12px] font-bold text-admin-muted">{t("lead")}</span>
                ) : null}
              </span>
              {locked ? null : (
                <span className="flex gap-2">
                  {i > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={ADMIN_BTN_OUTLINE}
                      aria-label={t("makeLeadName", { name: trainer.name })}
                      onClick={() => change([trainer, ...list.filter((tr) => tr !== trainer)])}
                    >
                      {t("makeLead")}
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={ADMIN_BTN_OUTLINE}
                    aria-label={t("removeName", { name: trainer.name })}
                    onClick={() => change(list.filter((tr) => tr !== trainer))}
                  >
                    {t("remove")}
                  </Button>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      {locked ? null : all.error !== undefined ? (
        <div className="mt-3">
          <LoadError message={t("loadError")} onRetry={all.retry} />
        </div>
      ) : (
        <>
          <ControlField
            id="batch-add-trainer"
            label={t("add")}
            hint={list.length >= MAX ? t("max") : undefined}
            className="mt-3"
          >
            {(describedBy) => (
              <select
                ref={addRef}
                id="batch-add-trainer"
                aria-describedby={describedBy}
                className={controlClass}
                value=""
                disabled={!all.data || list.length >= MAX}
                onChange={(e) => {
                  const found = all.data?.trainers.find((tr) => tr.id === e.target.value);
                  if (found) setList([...list, { id: found.id, name: trainerName(found) }]);
                }}
              >
                <option value="">{t(all.data ? "choose" : "loading")}</option>
                {all.data?.trainers
                  .filter((tr) => !list.some((chosen) => chosen.id === tr.id))
                  .map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {trainerName(tr)} · {tr.id}
                    </option>
                  ))}
              </select>
            )}
          </ControlField>
          {failure ? (
            <p role="alert" className={cn(ALERT, "mt-3")}>
              {failure}
            </p>
          ) : null}
          <Button
            type="button"
            className="mt-4"
            disabled={!dirty || saving}
            onClick={() => void save()}
          >
            {saving ? tb("saving") : t("save")}
          </Button>
        </>
      )}
    </div>
  );
}
