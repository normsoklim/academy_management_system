"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError, setAdminRegistrationStatus, type AdminRegistration } from "@/lib/api/client";

import { canSetRegistrationStatus } from "./rules";

export type Failure = "invalidStatus" | "courseFull" | "paymentRequired" | "forbidden" | "generic";

function failureOf(e: unknown): Failure {
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
  if (code === "invalid_status") return "invalidStatus";
  if (code === "course_full") return "courseFull";
  if (code === "payment_required") return "paymentRequired";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

/** References being saved, so leaving a row and coming back cannot send the change twice. */
const inFlight = new Set<string>();

/**
 * Confirm and cancel for one registration (PATCH /api/admin/registrations/:reference). The used
 * button disappears after a change, so focus moves to the parent's result message (`noticeRef`).
 */
export function RegistrationActions({
  registration: r,
  onChanged,
  onFailedLate,
  noticeRef,
  compact = false,
}: {
  registration: AdminRegistration;
  onChanged: (registration: AdminRegistration) => void;
  /** Called instead of showing the error here when staff have already left this registration. */
  onFailedLate?: (reference: string, failure: Failure) => void;
  noticeRef: RefObject<HTMLElement | null>;
  /** Short labels and an outlined cancel button, for the side panel. */
  compact?: boolean;
}) {
  const tDetail = useTranslations("Admin.registrations.detail");
  const tPanel = useTranslations("Admin.registrations.panel");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const cancelled = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function change(next: "confirmed" | "cancelled") {
    if (inFlight.has(r.reference)) return;
    inFlight.add(r.reference);
    setFailure(null);
    setSaving(true);
    try {
      const { registration } = await setAdminRegistrationStatus(r.reference, next);
      cancelled.current = next === "cancelled";
      setCancelOpen(false);
      // Draw the result now, so the message exists before focus moves to it.
      flushSync(() => onChanged(registration));
      // The Confirm button is gone, so focus fell back to the body unless staff moved on.
      if (next === "confirmed" && document.activeElement === document.body) {
        noticeRef.current?.focus();
      }
    } catch (e) {
      if (errorStatus(e) === 401) return;
      if (mounted.current) setFailure(failureOf(e));
      else onFailedLate?.(r.reference, failureOf(e));
    } finally {
      inFlight.delete(r.reference);
      setSaving(false);
    }
  }

  const alert = failure ? (
    <p
      role="alert"
      className="col-span-full w-full rounded-md border border-destructive bg-destructive/10 p-3 text-[13px] font-semibold text-destructive"
    >
      {tDetail(`errors.${failure}`)}
    </p>
  ) : null;

  return (
    <>
      {canSetRegistrationStatus(r.status, "confirmed") && (
        <Button type="button" disabled={saving} onClick={() => void change("confirmed")}>
          {saving && !cancelOpen
            ? tDetail("saving")
            : compact
              ? tPanel("confirm")
              : tDetail("confirm")}
        </Button>
      )}
      {canSetRegistrationStatus(r.status, "cancelled") && (
        <Dialog
          open={cancelOpen}
          onOpenChange={(open) => {
            if (saving) return; // Closing now would look like the cancellation was called off.
            setCancelOpen(open);
            setFailure(null);
            if (open) cancelled.current = false;
          }}
        >
          <DialogTrigger asChild>
            <Button type="button" variant="cancel" disabled={saving}>
              {compact ? tPanel("cancel") : tDetail("cancel")}
            </Button>
          </DialogTrigger>
          <DialogContent
            closeLabel={tDetail("cancelDialog.close")}
            onCloseAutoFocus={(event) => {
              if (!cancelled.current || !noticeRef.current) return;
              event.preventDefault();
              noticeRef.current.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>{tDetail("cancelDialog.title")}</DialogTitle>
              <DialogDescription>
                {tDetail("cancelDialog.description", {
                  reference: r.reference,
                  name: r.name,
                  course: r.courseCode,
                })}
              </DialogDescription>
            </DialogHeader>
            {alert}
            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                autoFocus
                disabled={saving}
                onClick={() => setCancelOpen(false)}
              >
                {tDetail("cancelDialog.keep")}
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={saving}
                onClick={() => void change("cancelled")}
              >
                {saving ? tDetail("saving") : tDetail("cancelDialog.confirm")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {cancelOpen ? null : alert}
    </>
  );
}
