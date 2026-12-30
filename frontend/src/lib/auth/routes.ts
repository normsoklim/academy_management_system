// T4.4: pages that need a signed-in user. The proxy redirects to login without a session cookie;
// the API still decides access (a student can reach /admin here, and admin pages check the role).
export const SESSION_COOKIES = ["aa_access", "aa_refresh"] as const;

// Readable by JavaScript on purpose, so the page can skip GET /api/auth/me when no session exists.
// It is only a hint set from the real httpOnly cookies by the proxy; it grants no access.
export const SESSION_HINT_COOKIE = "aa_session";

export function hasSessionHint(cookie: string) {
  return cookie
    .split(";")
    .some((part) => part.trim().startsWith(`${SESSION_HINT_COOKIE}=`));
}

export function isProtectedPath(pathname: string) {
  return /^\/(?:(?:en|km)\/)?(?:account|learn)(?:\/|$)|^\/admin(?:\/|$)/.test(pathname);
}

/** Login page for a protected path; the admin portal is English only. */
export function loginUrl(pathname: string, search = "") {
  const locale = /^\/km(?:\/|$)/.test(pathname) ? "km" : "en";
  return `/${locale}/login?next=${encodeURIComponent(pathname + search)}`;
}
