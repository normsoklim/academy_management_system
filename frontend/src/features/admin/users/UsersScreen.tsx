"use client";

import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
  ShieldAlertIcon,
  Trash2Icon,
} from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { DataTable, type CsvColumn } from "@/components/admin/DataTable";
import { adminTable } from "@/components/admin/table";
import { Button } from "@/components/admin/button";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getStaffUsers, type AdminUser } from "@/lib/api/client";
import { removableRoles } from "@/lib/auth/permissions";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";
import { cn } from "@/lib/utils";

import {
  ADMIN_BTN_OUTLINE,
  ADMIN_BTN_PRIMARY,
  ADMIN_PANEL,
  AdminPageHeader,
  AdminStatCard,
} from "../components/AdminPage";
import { DeleteUserDialog } from "./DeleteUserDialog";
import { UserFormDialog } from "./UserFormDialog";

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "forbidden" }
  | { status: "ready"; users: AdminUser[] };

const columnHelper = adminTable.createAppColumnHelper<AdminUser>();
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Phnom_Penh",
});

function formatDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateFormatter.format(date);
}

function displayName(user: AdminUser) {
  return user.name.trim() || user.email;
}

function initials(name: string) {
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function RoleBadge({ role }: { role: AdminUser["role"] }) {
  const t = useTranslations("Admin.roles");
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold",
        role === "admin" ? "bg-[#fdecec] text-admin-brand" : "bg-admin-line text-[#4c4944]",
      )}
    >
      {t(role)}
    </span>
  );
}

// T5.2, P2.0-08: staff accounts screen. Lists staff from GET /api/admin/users, creates accounts
// with POST /api/admin/users and deletes them with DELETE /api/admin/users/:id, limited to the
// roles the current user may manage. Nobody can delete their own account.
export function UsersScreen() {
  const t = useTranslations("Admin");
  const tUsers = useTranslations("Admin.users");
  const session = useSession();
  const currentUserId = session.user?.id;
  const currentUserRole = session.user?.role;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<AdminUser | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: "created" | "deleted";
    email: string;
  } | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    let active = true;
    getStaffUsers().then(
      ({ users }) => {
        if (active) setState({ status: "ready", users });
      },
      (e) => {
        // A 401 is already redirecting to login from apiFetch; keep the loading state until then.
        if (!active || errorStatus(e) === 401) return;
        setState({ status: errorStatus(e) === 403 ? "forbidden" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  function handleCreated(user: AdminUser) {
    setState((current) =>
      current.status === "ready"
        ? { status: "ready", users: [user, ...current.users.filter((u) => u.id !== user.id)] }
        : current,
    );
    setStatusMessage({ kind: "created", email: user.email });
    setDialogOpen(false);
  }

  function handleDeleted(user: AdminUser) {
    setState((current) =>
      current.status === "ready"
        ? { status: "ready", users: current.users.filter((item) => item.id !== user.id) }
        : current,
    );
    setStatusMessage({ kind: "deleted", email: user.email });
    setDeletingUser(null);
  }

  const users = useMemo(() => (state.status === "ready" ? state.users : []), [state]);
  const stats = useMemo(
    () => ({
      total: users.length,
      accountants: users.filter((user) => user.role === "finance").length,
      coordinators: users.filter((user) => user.role === "coordinator").length,
    }),
    [users],
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((user) => `${user.name} ${user.email}`, {
          id: "name",
          header: tUsers("columns.name"),
          cell: ({ row }) => (
            <div className="flex min-w-44 items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#fdecec] text-[10px] font-bold text-admin-brand"
              >
                {initials(displayName(row.original))}
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-admin-ink">{displayName(row.original)}</p>
                {row.original.name.trim() !== "" && (
                  <p className="mt-0.5 text-[12px] text-admin-muted">{row.original.email}</p>
                )}
              </div>
            </div>
          ),
        }),
        columnHelper.accessor((user) => t(`roles.${user.role}`), {
          id: "role",
          header: tUsers("columns.role"),
          cell: ({ row }) => <RoleBadge role={row.original.role} />,
        }),
        columnHelper.accessor("createdAt", {
          header: tUsers("columns.created"),
          enableGlobalFilter: false,
          cell: (info) => (
            <span className="whitespace-nowrap text-admin-muted">
              {formatDate(info.getValue())}
            </span>
          ),
        }),
        columnHelper.display({
          id: "actions",
          header: tUsers("columns.actions"),
          enableSorting: false,
          enableGlobalFilter: false,
          cell: ({ row }) => {
            const user = row.original;
            if (user.id === currentUserId) {
              return (
                <span className="text-[12px] font-semibold whitespace-nowrap text-admin-muted">
                  {tUsers("delete.self")}
                </span>
              );
            }
            if (!currentUserRole || !removableRoles(currentUserRole).includes(user.role)) {
              return null;
            }
            return (
              <Button
                type="button"
                variant="outline"
                size="xs"
                aria-label={tUsers("delete.label", { name: displayName(user) })}
                className="border-destructive/30 text-destructive shadow-none hover:bg-destructive/5"
                onClick={(event) => {
                  deleteTriggerRef.current = event.currentTarget;
                  setStatusMessage(null);
                  setDeletingUser(user);
                }}
              >
                <Trash2Icon aria-hidden="true" />
                {tUsers("delete.action")}
              </Button>
            );
          },
        }),
      ]),
    [currentUserId, currentUserRole, t, tUsers],
  );

  const csvColumns = useMemo<CsvColumn<AdminUser>[]>(
    () => [
      { header: tUsers("columns.name"), value: displayName },
      { header: tUsers("columns.email"), value: (user) => user.email },
      { header: tUsers("columns.role"), value: (user) => t(`roles.${user.role}`) },
      { header: tUsers("columns.created"), value: (user) => formatDate(user.createdAt) },
    ],
    [t, tUsers],
  );

  // Rendered by the table so its search box and export button sit in the page header.
  const header = (controls?: ReactNode) => (
    <>
      <AdminPageHeader
        title={t("nav.users")}
        subtitle={t("sections.users")}
        actions={
          <>
            {controls}
            <Button
              ref={addButtonRef}
              type="button"
              onClick={() => {
                setStatusMessage(null);
                setDialogOpen(true);
              }}
              disabled={state.status !== "ready"}
              className={ADMIN_BTN_PRIMARY}
            >
              {tUsers("add")}
            </Button>
          </>
        }
      />

      {statusMessage && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-md bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {statusMessage.kind === "created"
            ? tUsers("created", { email: statusMessage.email })
            : tUsers("deleted", { email: statusMessage.email })}
        </p>
      )}

      <div className={cn("grid grid-cols-2 gap-3 sm:gap-4", features.payments && "lg:grid-cols-3")}>
        <AdminStatCard
          label={tUsers("stats.total")}
          value={state.status !== "ready" ? "—" : stats.total}
          hint={tUsers("stats.totalHint")}
        />
        {features.payments && (
          <AdminStatCard
            label={tUsers("stats.accountants")}
            value={state.status !== "ready" ? "—" : stats.accountants}
            hint={tUsers("stats.accountantsHint")}
          />
        )}
        <AdminStatCard
          label={tUsers("stats.coordinators")}
          value={state.status !== "ready" ? "—" : stats.coordinators}
          hint={tUsers("stats.coordinatorsHint")}
        />
      </div>
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      {state.status === "error" || state.status === "forbidden" ? header() : null}
      {state.status === "forbidden" ? (
        <div className="mx-auto w-full max-w-xl">
          <div className={cn(ADMIN_PANEL, "p-8 text-center")}>
            <ShieldAlertIcon aria-hidden="true" className="mx-auto size-8 text-admin-brand" />
            <h2 className="mt-4 text-2xl font-extrabold text-admin-ink">{t("pageDenied.title")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-admin-muted">{t("pageDenied.text")}</p>
            <Button asChild className={cn("mt-6", ADMIN_BTN_PRIMARY)}>
              <NextLink href="/admin">{t("pageDenied.back")}</NextLink>
            </Button>
          </div>
        </div>
      ) : state.status === "error" ? (
        <div className={cn(ADMIN_PANEL, "border-destructive/40 p-6 md:p-8")}>
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"
            >
              <AlertTriangleIcon className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold">{tUsers("loadErrorTitle")}</h2>
              <p className="mt-1 text-sm leading-relaxed text-admin-muted">
                {tUsers("loadErrorText")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className={cn("mt-5", ADMIN_BTN_OUTLINE)}
            onClick={retry}
          >
            <RefreshCwIcon aria-hidden="true" />
            {tUsers("retry")}
          </Button>
        </div>
      ) : (
        <DataTable
          header={header}
          data={users}
          columns={columns}
          csvColumns={csvColumns}
          isLoading={state.status === "loading"}
          caption={tUsers("caption")}
          searchPlaceholder={tUsers("searchPlaceholder")}
          emptyMessage={tUsers("empty")}
          exportFilename="staff-accounts.csv"
          getRowId={(user) => user.id}
        />
      )}

      {state.status === "ready" && (
        <>
          <UserFormDialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            onCreated={handleCreated}
            returnFocusRef={addButtonRef}
          />
          <DeleteUserDialog
            user={deletingUser}
            onOpenChange={(open) => {
              if (!open) setDeletingUser(null);
            }}
            onDeleted={handleDeleted}
            returnFocusRef={addButtonRef}
            triggerRef={deleteTriggerRef}
          />
        </>
      )}
    </section>
  );
}
