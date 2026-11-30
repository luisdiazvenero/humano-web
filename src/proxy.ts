import { NextResponse, type NextRequest } from "next/server"

import { isAdminPath } from "@/lib/admin/config"

/**
 * - Pasa la ruta a la página (x-pathname) para que el layout sepa el idioma.
 * - Panel interno (/suitezero): sin indexación, sin caché, sin Referer, y
 *   marcado con x-admin para que el layout no cargue analítica.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  if (isAdminPath(pathname)) {
    const headers = new Headers(req.headers)
    headers.set("x-pathname", pathname)
    headers.set("x-admin", "1")
    const res = NextResponse.next({ request: { headers } })
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive")
    res.headers.set("Referrer-Policy", "no-referrer")
    res.headers.set("Cache-Control", "no-store")
    return res
  }

  const res = NextResponse.next()
  res.headers.set("x-pathname", pathname)
  return res
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|logo-humano.svg|chatbot/|api/).*)",
  ],
}
