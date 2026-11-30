/**
 * Configuración del panel interno (libro de reclamaciones).
 *
 * El panel vive en una ruta fija, /suitezero: no usa palabras que rastrean
 * los bots (admin, panel, login, dashboard…). La protección real es el
 * acceso con usuario y contraseña (ver auth.ts), no la ruta.
 *
 * Variables de entorno:
 *  - ADMIN_SESSION_SECRET  clave para firmar la sesión, 32+ caracteres.
 *    Sin ella el panel queda apagado (404).
 *  - ADMIN_ORIGIN          opcional: dominio de los enlaces que salen por correo
 */

export const ADMIN_BASE = "/suitezero"

/** El panel solo funciona si hay clave para firmar sesiones */
export function adminEnabled(): boolean {
  return (process.env.ADMIN_SESSION_SECRET?.length ?? 0) >= 32
}

/** Ruta de una página del panel: adminHref("/reclamaciones") */
export function adminHref(path = ""): string {
  // "/" y "/?x=1" apuntan a la raíz del panel, sin barra final
  const trimmed = path.replace(/^\/(?=\?|$)/, "")
  const suffix = trimmed && !trimmed.startsWith("/") && !trimmed.startsWith("?") ? `/${trimmed}` : trimmed
  return `${ADMIN_BASE}${suffix}`
}

export const isAdminPath = (pathname: string) =>
  pathname === ADMIN_BASE || pathname.startsWith(`${ADMIN_BASE}/`)

/**
 * Origen para los enlaces que salen por correo. No se toma de la cabecera
 * Host de la petición: alguien podría falsearla y hacer que el enlace
 * apunte a otro dominio.
 */
export function adminOrigin(): string {
  const explicit = process.env.ADMIN_ORIGIN?.trim()
  if (explicit) return explicit.replace(/\/$/, "")
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000"
  return "https://www.humanolima.com"
}
