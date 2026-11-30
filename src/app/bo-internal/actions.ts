"use server"

import { redirect } from "next/navigation"

import { consumeLoginToken, logout, requestLoginLink, requireAdmin } from "@/lib/admin/auth"
import { addNote, changeStatus, getClaim, isClaimStatus, sendResponse } from "@/lib/admin/claims"
import { adminHref } from "@/lib/admin/config"
import { isValidEmail } from "@/lib/web/form-utils"

/*
 * Cada acción comprueba la sesión por su cuenta: una acción de servidor se
 * puede invocar directamente, sin pasar por la página que la muestra.
 */

const text = (form: FormData, key: string, max = 5000) =>
  String(form.get(key) ?? "").trim().slice(0, max)

export async function requestLinkAction(form: FormData) {
  const email = text(form, "email", 200)
  if (isValidEmail(email)) {
    try {
      await requestLoginLink(email)
    } catch (error) {
      console.error("[admin] No se pudo enviar el enlace de acceso", error)
    }
  }
  // Misma respuesta siempre: no se revela si el correo está autorizado
  redirect(adminHref("/?enviado=1"))
}

export async function loginAction(form: FormData) {
  const ok = await consumeLoginToken(text(form, "t", 200))
  redirect(ok ? adminHref("/reclamaciones") : adminHref("/?caducado=1"))
}

export async function logoutAction() {
  await logout()
  redirect(adminHref("/"))
}

export async function changeStatusAction(form: FormData) {
  const user = await requireAdmin()
  const id = text(form, "id", 64)
  const status = text(form, "status", 32)
  const claim = await getClaim(id)
  if (!claim || !isClaimStatus(status)) redirect(adminHref("/reclamaciones"))

  let error = ""
  try {
    await changeStatus(claim, status, user.email)
  } catch (e) {
    error = e instanceof Error ? e.message : "No se pudo cambiar el estado."
  }
  redirect(adminHref(`/reclamaciones/${id}${error ? `?error=${encodeURIComponent(error)}` : "?ok=estado"}`))
}

export async function addNoteAction(form: FormData) {
  const user = await requireAdmin()
  const id = text(form, "id", 64)
  const body = text(form, "body")
  const claim = await getClaim(id)
  if (!claim) redirect(adminHref("/reclamaciones"))
  if (body) await addNote(claim.id, user.email, body)
  redirect(adminHref(`/reclamaciones/${id}?ok=nota`))
}

export type ResponseState = { error?: string; body?: string }

export async function sendResponseAction(_prev: ResponseState, form: FormData): Promise<ResponseState> {
  const user = await requireAdmin()
  const id = text(form, "id", 64)
  const body = text(form, "body", 10000)
  if (form.get("confirm") !== "on") {
    return { error: "Marca la casilla de confirmación antes de enviar.", body }
  }
  const claim = await getClaim(id)
  if (!claim) return { error: "No se encontró la hoja.", body }

  const result = await sendResponse(claim, body, user.email)
  if (!result.ok) return { error: result.error, body }
  redirect(adminHref(`/reclamaciones/${id}?ok=respuesta`))
}
