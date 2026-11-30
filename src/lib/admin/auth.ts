import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { adminHref, adminOrigin, adminPathSegment } from "@/lib/admin/config"
import { db, q } from "@/lib/admin/db"
import { sendMail } from "@/lib/web/mailer"
import { escapeHtml } from "@/lib/web/form-utils"

/**
 * Acceso al admin: enlace de un solo uso enviado al correo.
 *
 * 1. La persona escribe su correo. Si está en admin_users (activa), se le
 *    manda un enlace que caduca en 15 minutos. La respuesta en pantalla es la
 *    misma esté o no autorizada, para no revelar qué correos tienen acceso.
 * 2. El enlace abre una página con un botón "Entrar". El token se consume al
 *    pulsarlo, no al abrir el enlace: los filtros de correo que visitan los
 *    enlaces para revisarlos no gastan el acceso.
 * 3. Se guarda una cookie firmada (HMAC) válida 12 horas, limitada a la ruta
 *    del admin. En cada petición se comprueba además que la persona siga
 *    activa, así que desactivarla corta el acceso al momento.
 */

const SESSION_COOKIE = "hb_session"
const SESSION_HOURS = 12
const TOKEN_MINUTES = 15
const MAX_LINKS_PER_15_MIN = 3

export type AdminUser = { email: string; name: string }

function sessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET no está configurada (mínimo 32 caracteres)")
  }
  return secret
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex")
const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(payload).digest("base64url")

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

async function findActiveUser(email: string): Promise<AdminUser | null> {
  const rows = await db<Array<AdminUser & { active: boolean }>>(
    "GET",
    `admin_users?select=email,name,active&email=eq.${q(normalizeEmail(email))}&limit=1`
  )
  const user = rows?.[0]
  return user && user.active ? { email: user.email, name: user.name } : null
}

/** Paso 1: enviar el enlace. No revela si el correo está autorizado. */
export async function requestLoginLink(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail)
  const user = await findActiveUser(email)
  if (!user) {
    console.warn("[admin] Intento de acceso con un correo no autorizado")
    return
  }

  // Límite de enlaces por correo para que nadie pueda inundar el buzón
  const since = new Date(Date.now() - TOKEN_MINUTES * 60_000).toISOString()
  const recent = await db<Array<{ token_hash: string }>>(
    "GET",
    `admin_login_tokens?select=token_hash&email=eq.${q(email)}&created_at=gte.${q(since)}`
  )
  if ((recent?.length ?? 0) >= MAX_LINKS_PER_15_MIN) {
    console.warn("[admin] Límite de enlaces de acceso alcanzado para", email)
    return
  }

  const token = randomBytes(32).toString("base64url")
  await db("POST", "admin_login_tokens", {
    token_hash: sha256(token),
    email,
    expires_at: new Date(Date.now() + TOKEN_MINUTES * 60_000).toISOString(),
  })

  const link = `${adminOrigin()}${adminHref(`/ingresar?t=${token}`)}`
  const text =
    `Hola ${user.name}:\n\n` +
    `Para entrar al panel del libro de reclamaciones abre este enlace y pulsa "Entrar":\n${link}\n\n` +
    `Caduca en ${TOKEN_MINUTES} minutos y sirve una sola vez. Si no lo pediste, ignora este correo.`

  await sendMail({
    to: email,
    subject: "Tu enlace de acceso al panel (Hotel Humano)",
    text,
    html: `
      <div style="font-family:Helvetica,Arial,sans-serif;color:#003035;line-height:1.5">
        <p>Hola ${escapeHtml(user.name)}:</p>
        <p>Para entrar al panel del libro de reclamaciones abre este enlace y pulsa <strong>Entrar</strong>.</p>
        <p><a href="${escapeHtml(link)}" style="display:inline-block;background:#003035;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">Abrir el panel</a></p>
        <p style="color:#5b6f71;font-size:13px">Caduca en ${TOKEN_MINUTES} minutos y sirve una sola vez. Si no lo pediste, ignora este correo.</p>
      </div>`,
  })
}

/** Paso 2: consumir el token y abrir la sesión. Devuelve false si no vale. */
export async function consumeLoginToken(token: string): Promise<boolean> {
  if (!token || token.length > 128) return false
  const now = new Date().toISOString()

  // Marcar como usado solo si sigue sin usar y vigente: un único UPDATE
  // condicional evita que el mismo enlace sirva dos veces a la vez.
  const rows = await db<Array<{ email: string }>>(
    "PATCH",
    `admin_login_tokens?token_hash=eq.${q(sha256(token))}&used_at=is.null&expires_at=gt.${q(now)}`,
    { used_at: now },
    "return=representation"
  )
  const email = rows?.[0]?.email
  if (!email) return false

  const user = await findActiveUser(email)
  if (!user) return false

  const expires = Date.now() + SESSION_HOURS * 3_600_000
  const payload = `${Buffer.from(user.email).toString("base64url")}.${expires}`
  const jar = await cookies()
  jar.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/${adminPathSegment()}`,
    expires: new Date(expires),
  })
  return true
}

/** Usuario de la sesión actual, o null */
export async function currentAdmin(): Promise<AdminUser | null> {
  if (!adminPathSegment()) return null
  const jar = await cookies()
  const value = jar.get(SESSION_COOKIE)?.value
  if (!value) return null

  const [emailPart, expiresPart, signature] = value.split(".")
  if (!emailPart || !expiresPart || !signature) return null
  if (!safeEqual(signature, sign(`${emailPart}.${expiresPart}`))) return null
  if (Number(expiresPart) < Date.now()) return null

  const email = Buffer.from(emailPart, "base64url").toString()
  return findActiveUser(email)
}

/** Para páginas y acciones: sin sesión, vuelve al formulario de acceso */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin()
  if (!user) redirect(adminHref("/"))
  return user
}

export async function logout(): Promise<void> {
  const jar = await cookies()
  jar.set(SESSION_COOKIE, "", { path: `/${adminPathSegment()}`, maxAge: 0 })
}
