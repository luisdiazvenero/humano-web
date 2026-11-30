import { NextResponse, type NextRequest } from "next/server"

import { ADMIN_INTERNAL_PREFIX, adminPathSegment } from "@/lib/admin/config"

/**
 * - Pasa la ruta a la página (x-pathname) para que el layout sepa el idioma.
 * - Admin interno: la ruta secreta (ADMIN_PATH) se reescribe a la carpeta
 *   real src/app/bo-internal, y esa carpeta da 404 si se pide directamente.
 *   Ver src/lib/admin/config.ts.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  // La carpeta interna nunca se sirve con su nombre real
  if (pathname === ADMIN_INTERNAL_PREFIX || pathname.startsWith(`${ADMIN_INTERNAL_PREFIX}/`)) {
    return NextResponse.rewrite(new URL("/__not-found", req.url))
  }

  const segment = adminPathSegment()
  if (segment && (pathname === `/${segment}` || pathname.startsWith(`/${segment}/`))) {
    const url = req.nextUrl.clone()
    url.pathname = ADMIN_INTERNAL_PREFIX + pathname.slice(segment.length + 1)
    const headers = new Headers(req.headers)
    headers.set("x-pathname", url.pathname)
    headers.set("x-admin", "1")
    const res = NextResponse.rewrite(url, { request: { headers } })
    // Que ningún buscador lo indexe, y que la ruta no viaje en el Referer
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
