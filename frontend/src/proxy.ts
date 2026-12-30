import { NextResponse, type NextRequest } from "next/server";
import { hasLocale } from "next-intl";
import createMiddleware from "next-intl/middleware";

import {
  isProtectedPath,
  loginUrl,
  SESSION_COOKIES,
  SESSION_HINT_COOKIE,
} from "./lib/auth/routes";
import { routing } from "@/i18n/routing";

const intl = createMiddleware(routing);

const signedIn = (cookies: NextRequest["cookies"]) =>
  SESSION_COOKIES.some((c) => cookies.has(c));

export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // While Khmer is switched off (i18n/routing.ts), old /km links open the English page.
  if (/^\/km(?:\/|$)/.test(pathname) && !hasLocale(routing.locales, "km")) {
    return NextResponse.redirect(new URL(`/en${pathname.slice(3)}${search}`, request.url));
  }
  // T4.4: no session cookie at all means login first. Only presence is checked here;
  // the API verifies the tokens, and pages refresh or redirect on a 401 (apiFetch).
  const hasSession = signedIn(request.cookies);
  if (isProtectedPath(pathname) && !hasSession) {
    return NextResponse.redirect(new URL(loginUrl(pathname, search), request.url));
  }
  const response = /^\/admin(?:\/|$)/.test(pathname) ? NextResponse.next() : intl(request);
  // Keep the JavaScript-readable session hint in step with the httpOnly session cookies, so
  // signed-out visitors do not call /api/auth/me (a 401 in the browser console on every page).
  if (hasSession !== request.cookies.has(SESSION_HINT_COOKIE)) {
    if (hasSession) {
      response.cookies.set(SESSION_HINT_COOKIE, "1", {
        path: "/",
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 7 * 24 * 60 * 60,
      });
    } else {
      response.cookies.delete(SESSION_HINT_COOKIE);
    }
  }
  return response;
}

export const config = {
  // Every page except API calls, Next.js internals, files with a dot (favicon.ico) and the
  // developer pages. The admin portal (English only) passes through for the login check alone.
  matcher: "/((?!(?:api|dev)(?:/|$)|_next|_vercel|.*\\..*).*)",
};
