import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true"

const ALLOWED_PREFIXES = [
  "/enron",
  "/chat/enron",
  "/api/rooms/enron",
  "/api/chat",
  "/api/exit-survey",
]

function isAllowedDemoPath(pathname: string): boolean {
  if (pathname.startsWith("/_next")) return true
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return true
  return ALLOWED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

export function middleware(request: NextRequest) {
  if (!DEMO_MODE) {
    return NextResponse.next()
  }

  const { pathname } = request.nextUrl

  if (pathname === "/" || !isAllowedDemoPath(pathname)) {
    return NextResponse.redirect(new URL("/enron", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
