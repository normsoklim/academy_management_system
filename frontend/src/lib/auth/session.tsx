"use client";

import { useLocale, useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { Toast } from "@/components/ui/toast";
import { rememberMember } from "@/features/membership/remembered";
import {
  ApiError,
  getMe,
  getRolePermissions,
  getRoles,
  logout as logoutRequest,
  type SessionUser,
} from "@/lib/api/client";
import { setRolePermissions, setRoles } from "@/lib/auth/permissions";

type Session =
  | { status: "loading"; user: null }
  | { status: "signed-in"; user: SessionUser }
  | { status: "signed-out"; user: null }
  | { status: "error"; user: null }; // the API failed, so we do not know

const SessionContext = createContext<
  | (Session & {
      logout: () => Promise<void>;
      /** After the student changed the picture, so the header shows it without a reload. */
      setPhoto: (photoUrl: string | null) => void;
    })
  | null
>(null);

// T4.4: who is signed in, from GET /api/auth/me. Tokens stay in httpOnly cookies; this only
// holds the user the API returns. Login and logout reload the page, so one fetch per load is enough.
export function SessionProvider({ children }: { children: ReactNode }) {
  const locale = useLocale();
  const t = useTranslations("Nav");
  const [logoutFailed, setLogoutFailed] = useState(false);
  const loggingOut = useRef<"sending" | "done">(undefined);
  const [session, setSession] = useState<Session>({ status: "loading", user: null });

  useEffect(() => {
    let active = true;
    getMe().then(
      async ({ user }) => {
        if (!active) return;
        // Normalise the backend role code to lowercase and remove underscores so it matches the frontend
        // Role type (e.g. "SUPER_ADMIN" → "superadmin"). The permission shortcuts
        // in lib/auth/permissions.ts (can/isStaffRole) compare against lowercase.
        const normalisedUser: SessionUser = {
          ...user,
          role: user.role.toLowerCase().replace(/_/g, "") as SessionUser["role"],
        };
        setSession({ status: "signed-in", user: normalisedUser });
        // Load role and permission data from the backend so permission checks reflect
        // the database, not the static fallback table. Backend role codes are lowercased
        // by setRoles to match the frontend Role type (e.g. "SUPER_ADMIN" → "superadmin").
        try {
          const roles = await getRoles();
          setRoles(roles);
          await Promise.all(
            roles.map((role) =>
              getRolePermissions(role.id).then(({ permissions }) =>
                setRolePermissions(role.id, permissions),
              ),
            ),
          );
        } catch {
          // Roles/permissions are non-fatal: permission checks fall back to the static table.
        }
      },
      (e: unknown) =>
        setSession({
          status: e instanceof ApiError && e.status === 401 ? "signed-out" : "error",
          user: null,
        }),
    );
    return () => {
      active = false;
    };
  }, []);

  // Back can bring a page back as it was, with its data, after the session ended.
  const signedIn = session.status === "signed-in";
  useEffect(() => {
    if (!signedIn) return;
    const restored = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, [signedIn]);

  function leave() {
    // Full load on purpose: every component and server page starts again signed out.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/${locale}`);
  }

  const setPhoto = (photoUrl: string | null) =>
    setSession((s) => (s.status === "signed-in" ? { ...s, user: { ...s.user, photoUrl } } : s));

  async function logout() {
    // A second click must not report a failure while the first one is leaving the page.
    if (loggingOut.current === "sending") return;
    // Logged out, but the visitor stopped the page load that follows.
    if (loggingOut.current === "done") return leave();
    // A page with unsaved work may ask first and stop the logout (trainer portal).
    if (!window.dispatchEvent(new Event("admin:logout", { cancelable: true }))) return;
    loggingOut.current = "sending";
    setLogoutFailed(false);
    try {
      await logoutRequest();
    } catch (e) {
      // Only the server can clear the cookies. On a 401 the session is over already; after any other
      // failure it still works, so say so instead of showing a page that looks signed out.
      if (!(e instanceof ApiError && e.status === 401)) {
        window.dispatchEvent(new Event("admin:logout-failed"));
        setLogoutFailed(true);
        loggingOut.current = undefined;
        return;
      }
    }
    loggingOut.current = "done";
    rememberMember(false);
    leave();
  }

  return (
    <SessionContext value={{ ...session, logout, setPhoto }}>
      {children}
      {logoutFailed ? (
        <div className="fixed inset-x-4 bottom-4 z-50 rounded-2xl bg-card sm:left-auto">
          <Toast
            tone="error"
            title={t("logoutFailedTitle")}
            description={t("logoutFailedText")}
            onDismiss={() => setLogoutFailed(false)}
            dismissLabel={t("dismiss")}
          />
        </div>
      ) : null}
    </SessionContext>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs <SessionProvider>");
  return session;
}
