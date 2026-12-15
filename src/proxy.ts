import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Quick cookie check only; real authorization is enforced server-side in requireBusinessContext().
export function proxy(request: NextRequest) {
  const hasSession = !!getSessionCookie(request);
  if (!hasSession) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*"] };
