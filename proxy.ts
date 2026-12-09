import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { TOKEN_KEY, isTokenExpired } from "@/src/shared/utils/token";

const PUBLIC_AUTH_ROUTES = ["/login"];

function isPublicAuthRoute(pathname: string): boolean {
  return PUBLIC_AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(TOKEN_KEY.ACCESS_TOKEN)?.value;
  const hasValidToken = Boolean(token) && !isTokenExpired(token);

  if (isPublicAuthRoute(pathname)) {
    if (hasValidToken) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    const response = NextResponse.next();
    if (token) {
      response.cookies.delete(TOKEN_KEY.ACCESS_TOKEN);
    }
    return response;
  }

  if (!hasValidToken) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("redirect", `${pathname}${search}`);
    }

    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(TOKEN_KEY.ACCESS_TOKEN);
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
