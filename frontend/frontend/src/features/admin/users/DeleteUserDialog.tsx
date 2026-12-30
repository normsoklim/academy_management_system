"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type RefObject } from "react";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError, deleteStaffUser, type AdminUser } from "@/lib/api/client";

type Failure = "self" | "forbidden" | "generic";

// T5.2: confirmation dialog for DELETE /api/admin/users/:id. The parent passes the account to
// delete (or null when closed) and removes the row after the API confirms the deletion.
export function DeleteUserDialog({
  user,
  onOpenChange,
  onDeleted,
  returnFocusRef,
  triggerRef,
}: {
  user: AdminUser | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (user: AdminUser) => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
  triggerRef?: RefObject<HTMLButtonElement | null>;
}) {
  const tDelete = useTranslations("Admin.users.delete");
  const deletedRef = useRef(false);

  return (
    <Dialog
      open={user !== null}
      onOpenChange={(open) => {
        if (!open) deletedRef.current = false;
        onOpenChange(open);
      }}
    >
      <DialogContent
        closeLabel={tDelete("close")}
        onCloseAutoFocus={(event) => {
          // The dialog is opened from a row button (not DialogTrigger), so put focus back
          // there on cancel or Escape. After a delete the row is gone, so focus the Add button.
          event.preventDefault();
          if (deletedRef.current) {
            returnFocusRef?.current?.focus();
            return;
          }
          if (triggerRef?.current?.isConnected) triggerRef.current.focus();
        }}
      >
        {user ? (
          <DeleteConfirmBody
            key={user.id}
            user={user}
            onCancel={() => onOpenChange(false)}
            onDeleted={(deleted) => {
              deletedRef.current = true;
              onDeleted(deleted);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DeleteConfirmBody({
  user,
  onCancel,
  onDeleted,
}: {
  user: AdminUser;
  onCancel: () => void;
  onDeleted: (user: AdminUser) => void;
}) {
  const tDelete = useTranslations("Admin.users.delete");
  const tErrors = useTranslations("Admin.users.delete.errors");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirm() {
    if (deleting) return;
    setFailure(null);
    setDeleting(true);
    try {
      await deleteStaffUser(user.id);
      onDeleted(user);
    } catch (e) {
      if (errorStatus(e) === 401) return;
      if (
        e instanceof ApiError &&
        e.status === 409 &&
        (e.body as { code?: string } | null)?.code === "cannot_delete_self"
      ) {
        setFailure("self");
      } else if (errorStatus(e) === 403) {
        setFailure("forbidden");
      } else {
        setFailure("generic");
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{tDelete("title")}</DialogTitle>
        <DialogDescription>
          {user.name.trim()
            ? tDelete("description", { name: user.name, email: user.email })
            : tDelete("descriptionEmail", { email: user.email })}
        </DialogDescription>
      </DialogHeader>

      {failure && (
        <div
          role="alert"
          className="rounded-md border border-destructive bg-destructive/10 p-4 text-sm"
        >
          {failure === "self" ? (
            <p className="font-semibold text-destructive">{tErrors("cannotDeleteSelf")}</p>
          ) : failure === "forbidden" ? (
            <p className="font-semibold text-destructive">{tErrors("forbidden")}</p>
          ) : (
            <>
              <p className="font-semibold text-destructive">{tErrors("genericTitle")}</p>
              <p className="mt-0.5">{tErrors("genericText")}</p>
            </>
          )}
        </div>
      )}

      <DialogFooter className="mt-2">
        <Button type="button" variant="cancel" onClick={onCancel} disabled={deleting} autoFocus>
          {tDelete("cancel")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={() => void confirm()}
          disabled={deleting}
        >
          {deleting ? tDelete("deleting") : tDelete("confirm")}
        </Button>
      </DialogFooter>
    </>
  );
}
