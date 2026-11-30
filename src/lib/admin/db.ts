/**
 * Acceso mínimo a Supabase (PostgREST) para el admin, con la secret key.
 * Igual que submissions.ts: llamadas HTTP, sin dependencias nuevas.
 *
 * A diferencia de los formularios públicos, aquí los errores SÍ se lanzan:
 * en el admin es mejor ver un fallo que creer que algo se guardó.
 */

export class DbError extends Error {}

function credentials() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new DbError("Supabase no está configurado (SUPABASE_URL / SUPABASE_SECRET_KEY)")
  return { url, key }
}

type Method = "GET" | "POST" | "PATCH"

export async function db<T = unknown>(
  method: Method,
  pathAndQuery: string,
  body?: unknown,
  prefer?: string
): Promise<T> {
  const { url, key } = credentials()
  const response = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  })

  if (!response.ok) {
    const detail = await response.text()
    throw new DbError(`Supabase ${response.status} en ${method} ${pathAndQuery.split("?")[0]}: ${detail}`)
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** Codifica un valor para un filtro de PostgREST (?col=eq.<valor>) */
export const q = (value: string) => encodeURIComponent(value)
