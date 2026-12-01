import { getSessionCookie } from "better-auth/cookies"
import { NextRequest, NextResponse } from "next/server"

// Optimistic check only: pages and use cases verify the session for real
export function proxy(req: NextRequest) {
  if (getSessionCookie(req)) return NextResponse.next()

  const signIn = new URL("/sign-in", req.url)
  signIn.searchParams.set("next", req.nextUrl.pathname)

  return NextResponse.redirect(signIn)
}

export const config = {
  matcher: ["/w/:path*", "/onboarding"],
}
