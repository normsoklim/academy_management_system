"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { setAdminRegistrationStatus, type AdminRegistration } from "@/lib/api/client";

import { ControlField, controlClass } from "../courses/CourseParts";
import { ActionDialog, type DialogBase } from "./ActionDialog";
import { moveRegistration, type OtherBatch } from "./api";
import { formatDay } from "./parts";

export function CancelEnrollment({
  person,
  ...dialog
}: DialogBase & { person: AdminRegistration }) {
  const t = useTranslations("Admin.batches.roster");
  return (
    <ActionDialog
      {...dialog}
      danger
      title={t("cancelTitle")}
      description={t("cancelText", { name: person.name, reference: person.reference })}
      confirmLabel={t("cancelConfirm")}
      onConfirm={async () => {
        await setAdminRegistrationStatus(person.reference, "cancelled");
        return { message: t("cancelled", { name: person.name }) };
      }}
    />
  );
}

export function MoveEnrollment({
  person,
  targets,
  ...dialog
}: DialogBase & { person: AdminRegistration; targets: OtherBatch[] }) {
  const t = useTranslations("Admin.batches.roster");
  const tStatus = useTranslations("Admin.trainerPortal.status");
  const [batchId, setBatchId] = useState("");

  return (
    <ActionDialog
      {...dialog}
      title={t("moveTitle", { name: person.name })}
      description={t("moveText")}
      confirmLabel={t("moveConfirm")}
      disabled={!batchId}
      onConfirm={async () => {
        const { registration } = await moveRegistration(person.reference, batchId);
        return {
          message: t("moved", { name: person.name, code: registration.courseCode }),
        };
      }}
    >
      <ControlField id="move-target" label={t("target")} required>
        {() => (
          <select
            id="move-target"
            required
            className={controlClass}
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
          >
            <option value="">{t("chooseBatch")}</option>
            {targets.map((b) => (
              <option key={b.id} value={b.id}>
                {t("option", {
                  code: b.code,
                  date: formatDay(b.startsAt),
                  status: tStatus(b.status),
                  left: b.seatsLeft,
                })}
              </option>
            ))}
          </select>
        )}
      </ControlField>
    </ActionDialog>
  );
}
