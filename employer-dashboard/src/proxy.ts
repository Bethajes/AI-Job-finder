import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, isPublicPage } from "@/lib/navigation";

/** Pages that only make sense signed out. */
const SIGNED_OUT_ONLY = ["/login", "/register", "/forgot-password"];
/** Links in emails: they must work whether or not someone is signed in. */
const EMAIL_LINKS = ["/verify-email", "/reset-password"];

/**
 * Convenience redirects only. The API authorizes every request, so nothing
 * here protects data.
 */
export function proxy(request: NextRequest) {
  const signedIn = request.cookies.has(SESSION_COOKIE);
  const { pathname } = request.nextUrl;
  if (EMAIL_LINKS.includes(pathname) || isPublicPage(pathname)) return NextResponse.next();
  const isAuthPage = SIGNED_OUT_ONLY.includes(pathname);

  if (!signedIn && !isAuthPage) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (signedIn && isAuthPage) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|images).*)"],
};
