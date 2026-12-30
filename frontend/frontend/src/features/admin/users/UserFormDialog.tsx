"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState, type RefObject } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { applyFieldErrors, errorStatus, Field } from "@/features/auth/components/FormParts";
import { controlClass } from "@/features/admin/courses/CourseParts";
import { ApiError, createStaffUser, type AdminUser } from "@/lib/api/client";
import { assignableRoles } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";

import { createStaffSchema, type CreateStaffInput } from "./schema";

const ERROR_KEYS = ["emailInvalid", "roleInvalid", "emailTaken", "invalid"] as const;
type FieldErrorKey = (typeof ERROR_KEYS)[number];

type Failure = "forbidden" | "generic";

function StaffAccountForm({
  onCreated,
  onCancel,
}: {
  onCreated: (user: AdminUser) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Admin");
  const tUsers = useTranslations("Admin.users");
  const tErrors = useTranslations("Admin.users.errors");
  const [failure, setFailure] = useState<Failure | null>(null);
  const currentRole = useSession().user?.role;
  const roles = currentRole ? assignableRoles(currentRole) : [];
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreateStaffInput>({
    resolver: zodResolver(createStaffSchema),
    mode: "onTouched",
    defaultValues: { email: "", role: roles[0] ?? "coordinator" },
  });

  const fieldError = (name: keyof CreateStaffInput) => {
    const key = errors[name]?.message;
    if (!key) return undefined;
    return tErrors(
      (ERROR_KEYS as readonly string[]).includes(key) ? (key as FieldErrorKey) : "invalid",
    );
  };

  async function onSubmit(values: CreateStaffInput) {
    setFailure(null);
    try {
      const { user } = await createStaffUser(values);
      onCreated(user);
    } catch (e) {
      if (
        e instanceof ApiError &&
        e.status === 409 &&
        (e.body as { code?: string } | null)?.code === "email_taken"
      ) {
        setError("email", { type: "server", message: "emailTaken" }, { shouldFocus: true });
        return;
      }
      if (applyFieldErrors(e, setError)) return;
      if (errorStatus(e) === 401) return;
      if (errorStatus(e) === 403) {
        setFailure("forbidden");
        return;
      }
      setFailure("generic");
    }
  }

  const roleError = fieldError("role");

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="mt-1">
      {failure && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-destructive bg-destructive/10 p-4 text-sm"
        >
          {failure === "forbidden" ? (
            <p className="font-semibold text-destructive">{tErrors("forbidden")}</p>
          ) : (
            <>
              <p className="font-semibold text-destructive">{tErrors("genericTitle")}</p>
              <p className="mt-0.5">{tErrors("genericText")}</p>
            </>
          )}
        </div>
      )}

      <div className="flex flex-col gap-4">
        <Field
          id="staff-email"
          label={tUsers("form.email")}
          required
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder={tUsers("form.emailPlaceholder")}
          error={fieldError("email")}
          inputClassName={controlClass}
          {...register("email")}
        />
        <div>
          <label htmlFor="staff-role" className="mb-1.5 block text-[12px] font-bold text-admin-ink">
            {tUsers("form.role")}
            <span aria-hidden="true" className="text-destructive">
              {" "}
              *
            </span>
          </label>
          <select
            id="staff-role"
            aria-required="true"
            aria-invalid={roleError ? true : undefined}
            aria-describedby={roleError ? "staff-role-hint staff-role-error" : "staff-role-hint"}
            className={controlClass}
            {...register("role")}
          >
            {roles.map((role) => (
              <option key={role} value={role}>
                {t(`roles.${role}`)}
              </option>
            ))}
          </select>
          <p id="staff-role-hint" className="mt-1.5 text-xs leading-relaxed text-admin-muted">
            {tUsers("form.roleHint")}
            {roles.includes("finance") && ` ${tUsers("form.roleHintAccountant")}`}
          </p>
          {roleError && (
            <p id="staff-role-error" className="mt-1.5 text-sm text-destructive">
              {roleError}
            </p>
          )}
        </div>
      </div>

      <DialogFooter className="mt-6">
        <Button type="button" variant="cancel" onClick={onCancel}>
          {tUsers("form.cancel")}
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? tUsers("form.submitting") : tUsers("form.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function UserFormDialog({
  open,
  onOpenChange,
  onCreated,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (user: AdminUser) => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}) {
  const tUsers = useTranslations("Admin.users");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        closeLabel={tUsers("form.close")}
        onCloseAutoFocus={(event) => {
          if (!returnFocusRef?.current) return;
          event.preventDefault();
          returnFocusRef.current.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{tUsers("form.title")}</DialogTitle>
          <DialogDescription>{tUsers("form.description")}</DialogDescription>
        </DialogHeader>
        <StaffAccountForm onCreated={onCreated} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
