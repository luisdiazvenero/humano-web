import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto"
import { promisify } from "node:util"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"

import { ADMIN_BASE, adminHref, adminOrigin } from "@/lib/admin/config"
import { db, q } from "@/lib/admin/db"
import { sendMail } from "@/lib/web/mailer"
import { escapeHtml } from "@/lib/web/form-utils"

/**
 * Acceso a /suitezero: usuario (correo) y contraseña.
 *
 * - Solo entran los correos de admin_users marcados como activos.
 * - La contraseña se guarda como hash scrypt con sal. Tras 5 intentos
 *   fallidos la cuenta se bloquea 15 minutos.
 * - Para crear la contraseña la primera vez, o recuperarla, se pide un enlace
 *   al correo: caduca en 15 minutos, sirve una vez y se consume al guardar la
 *   contraseña (no al abrirlo, para que los filtros de correo que visitan los
 *   enlaces no lo gasten). La pantalla responde igual esté o no autorizado el
 *   correo, para no revelar quién tiene acceso.
 * - La sesión es una cookie firmada (HMAC) de 12 horas, limitada a
 *   /suitezero. En cada petición se comprueba que la persona siga activa:
 *   desactivarla corta el acceso al momento.
 */

const SESSION_COOKIE = "hb_session"
const SESSION_HOURS = 12
const TOKEN_MINUTES = 15
const MAX_LINKS_PER_15_MIN = 3
const MAX_FAILED_ATTEMPTS = 5
const LOCK_MINUTES = 15
export const MIN_PASSWORD_LENGTH = 10

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>

export type AdminUser = { email: string; name: string }

type UserRow = AdminUser & {
  active: boolean
  password_hash: string | null
  failed_attempts: number
  locked_until: string | null
}

function sessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret || secret.length < 32) {
    throw new Error("ADMIN_SESSION_SECRET no está configurada (mínimo 32 caracteres)")
  }
  return secret
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex")
const sign = (payload: string) => createHmac("sha256", sessionSecret()).update(payload).digest("base64url")

function safeEqual(a: Buffer | string, b: Buffer | string): boolean {
  const ab = Buffer.isBuffer(a) ? a : Buffer.from(a)
  const bb = Buffer.isBuffer(b) ? b : Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

// --- Contraseñas ------------------------------------------------------------

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, 64)
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltText, hashText] = stored.split("$")
  if (scheme !== "scrypt" || !saltText || !hashText) return false
  const hash = await scryptAsync(password, Buffer.from(saltText, "base64url"), 64)
  return safeEqual(hash, Buffer.from(hashText, "base64url"))
}

// Hash de relleno: se calcula aunque el correo no exista, para que el tiempo
// de respuesta no delate qué correos tienen acceso
let dummyHash: Promise<string> | null = null
const getDummyHash = () => (dummyHash ??= hashPassword(randomBytes(16).toString("hex")))

export function passwordProblem(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`
  if (password.length > 200) return "La contraseña es demasiado larga."
  if (password !== confirm) return "Las contraseñas no coinciden."
  return null
}

// --- Usuarios ---------------------------------------------------------------

async function findUser(email: string): Promise<UserRow | null> {
  const rows = await db<UserRow[]>(
    "GET",
    `admin_users?select=email,name,active,password_hash,failed_attempts,locked_until&email=eq.${q(normalizeEmail(email))}&limit=1`
  )
  return rows?.[0] ?? null
}

async function findActiveUser(email: string): Promise<AdminUser | null> {
  const user = await findUser(email)
  return user && user.active ? { email: user.email, name: user.name } : null
}

async function updateUser(email: string, fields: Record<string, unknown>) {
  await db("PATCH", `admin_users?email=eq.${q(email)}`, fields, "return=minimal")
}

// --- Sesión -----------------------------------------------------------------

async function startSession(email: string) {
  const expires = Date.now() + SESSION_HOURS * 3_600_000
  const payload = `${Buffer.from(email).toString("base64url")}.${expires}`
  const jar = await cookies()
  jar.set(SESSION_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: ADMIN_BASE,
    expires: new Date(expires),
  })
}

/** Usuario de la sesión actual, o null */
export async function currentAdmin(): Promise<AdminUser | null> {
  const jar = await cookies()
  const value = jar.get(SESSION_COOKIE)?.value
  if (!value) return null

  const [emailPart, expiresPart, signature] = value.split(".")
  if (!emailPart || !expiresPart || !signature) return null
  if (!safeEqual(signature, sign(`${emailPart}.${expiresPart}`))) return null
  if (Number(expiresPart) < Date.now()) return null

  return findActiveUser(Buffer.from(emailPart, "base64url").toString())
}

/** Para páginas y acciones: sin sesión, vuelve a la pantalla de acceso */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await currentAdmin()
  if (!user) redirect(adminHref("/"))
  return user
}

export async function logout(): Promise<void> {
  const jar = await cookies()
  jar.set(SESSION_COOKIE, "", { path: ADMIN_BASE, maxAge: 0 })
}

// --- Entrar con contraseña --------------------------------------------------

export type LoginResult = "ok" | "invalid" | "locked"

export async function loginWithPassword(rawEmail: string, password: string): Promise<LoginResult> {
  const email = normalizeEmail(rawEmail)
  const user = await findUser(email)

  if (!user || !user.active || !user.password_hash) {
    await verifyPassword(password, await getDummyHash())
    return "invalid"
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    return "locked"
  }

  if (!(await verifyPassword(password, user.password_hash))) {
    const failed = (user.failed_attempts ?? 0) + 1
    const lock = failed >= MAX_FAILED_ATTEMPTS
    await updateUser(email, {
      failed_attempts: lock ? 0 : failed,
      locked_until: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null,
    })
    if (lock) console.warn("[suitezero] Cuenta bloqueada por intentos fallidos:", email)
    return lock ? "locked" : "invalid"
  }

  await updateUser(email, { failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() })
  await startSession(email)
  return "ok"
}

// --- Crear o recuperar la contraseña por enlace ------------------------------

/** Envía el enlace para crear o cambiar la contraseña. No revela si el correo tiene acceso. */
export async function requestPasswordLink(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail)
  const user = await findActiveUser(email)
  if (!user) {
    console.warn("[suitezero] Enlace pedido para un correo sin acceso")
    return
  }

  // Límite de enlaces por correo, para que nadie pueda inundar el buzón
  const since = new Date(Date.now() - TOKEN_MINUTES * 60_000).toISOString()
  const recent = await db<Array<{ token_hash: string }>>(
    "GET",
    `admin_login_tokens?select=token_hash&email=eq.${q(email)}&created_at=gte.${q(since)}`
  )
  if ((recent?.length ?? 0) >= MAX_LINKS_PER_15_MIN) {
    console.warn("[suitezero] Límite de enlaces alcanzado para", email)
    return
  }

  const token = randomBytes(32).toString("base64url")
  await db("POST", "admin_login_tokens", {
    token_hash: sha256(token),
    email,
    expires_at: new Date(Date.now() + TOKEN_MINUTES * 60_000).toISOString(),
  })

  const link = `${adminOrigin()}${adminHref(`/clave?t=${token}`)}`
  const text =
    `Hola ${user.name}:\n\n` +
    `Para crear o cambiar tu contraseña de Suite Zero (Hotel Humano) abre este enlace:\n${link}\n\n` +
    `Caduca en ${TOKEN_MINUTES} minutos y sirve una sola vez. Si no lo pediste, ignora este correo: tu contraseña actual sigue igual.`

  await sendMail({
    to: email,
    subject: "Crear o cambiar tu contraseña (Hotel Humano)",
    text,
    html: `
      <div style="font-family:Helvetica,Arial,sans-serif;color:#003035;line-height:1.5">
        <p>Hola ${escapeHtml(user.name)}:</p>
        <p>Para crear o cambiar tu contraseña de Suite Zero (Hotel Humano) abre este enlace:</p>
        <p><a href="${escapeHtml(link)}" style="display:inline-block;background:#003035;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">Crear contraseña</a></p>
        <p style="color:#5b6f71;font-size:13px">Caduca en ${TOKEN_MINUTES} minutos y sirve una sola vez. Si no lo pediste, ignora este correo: tu contraseña actual sigue igual.</p>
      </div>`,
  })
}

/**
 * Guarda la contraseña con un enlace válido y abre la sesión.
 * Devuelve false si el enlace caducó o ya se usó.
 */
export async function setPasswordWithToken(token: string, password: string): Promise<boolean> {
  if (!token || token.length > 128) return false
  const now = new Date().toISOString()

  // Un único UPDATE condicional: el mismo enlace no puede servir dos veces
  const rows = await db<Array<{ email: string }>>(
    "PATCH",
    `admin_login_tokens?token_hash=eq.${q(sha256(token))}&used_at=is.null&expires_at=gt.${q(now)}`,
    { used_at: now },
    "return=representation"
  )
  const email = rows?.[0]?.email
  if (!email || !(await findActiveUser(email))) return false

  await updateUser(email, {
    password_hash: await hashPassword(password),
    password_set_at: now,
    failed_attempts: 0,
    locked_until: null,
    last_login_at: now,
  })
  await startSession(email)
  return true
}
