/**
 * Configuración del admin interno (libro de reclamaciones).
 *
 * La dirección pública del admin NO está en el código, porque este
 * repositorio es público: sale de la variable ADMIN_PATH, un segmento
 * aleatorio (p. ej. "k3P9x…"). El proxy (src/proxy.ts) la reescribe a la
 * carpeta interna src/app/bo-internal, y esa carpeta devuelve 404 si se pide
 * directamente.
 *
 * Ocultar la ruta solo frena a curiosos y bots: la seguridad real es el
 * acceso por enlace a correos autorizados (ver auth.ts).
 *
 * Variables de entorno:
 *  - ADMIN_PATH            segmento secreto, 16-64 caracteres [A-Za-z0-9_-]
 *  - ADMIN_SESSION_SECRET  clave para firmar la sesión, 32+ caracteres
 */

/** Carpeta real de las páginas del admin dentro de src/app */
export const ADMIN_INTERNAL_PREFIX = "/bo-internal"

const PATH_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

/** Segmento secreto, o null si el admin no está configurado (queda apagado) */
export function adminPathSegment(): string | null {
  const value = process.env.ADMIN_PATH?.trim()
  if (!value || !PATH_PATTERN.test(value)) return null
  return value
}

/** Ruta pública de una página del admin: adminHref("/reclamaciones") */
export function adminHref(path = ""): string {
  const segment = adminPathSegment()
  if (!segment) return "/"
  // "/" y "/?x=1" apuntan a la raíz del admin, sin barra final
  const trimmed = path.replace(/^\/(?=\?|$)/, "")
  const suffix = trimmed && !trimmed.startsWith("/") && !trimmed.startsWith("?") ? `/${trimmed}` : trimmed
  return `/${segment}${suffix}`
}

/**
 * Origen para los enlaces que salen por correo. No se toma de la cabecera
 * Host de la petición: alguien podría falsearla y hacer que el enlace de
 * acceso apunte a otro dominio.
 */
export function adminOrigin(): string {
  const explicit = process.env.ADMIN_ORIGIN?.trim()
  if (explicit) return explicit.replace(/\/$/, "")
  if (process.env.NODE_ENV !== "production") return "http://localhost:3000"
  return "https://www.humanolima.com"
}
