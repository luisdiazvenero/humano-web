import { db, q } from "@/lib/admin/db"
import {
  CLAIM_DEADLINE_DAYS,
  addBusinessDays,
  businessDaysUntil,
  limaDate,
  type CivilDate,
} from "@/lib/admin/business-days"
import { recipientFor } from "@/lib/web/form-recipients"
import { sendMail } from "@/lib/web/mailer"
import { contactFooter, renderEmail } from "@/lib/web/mail-templates"

/**
 * Trámite del libro de reclamaciones.
 *
 * La hoja (lo que escribió el consumidor) está en form_submissions y no se
 * modifica nunca. El trámite va aparte: claim_cases (estado y respuesta) y
 * claim_events (historial, solo se inserta).
 */

export const CLAIM_STATUSES = ["recibido", "en_revision", "respondido", "cerrado"] as const
export type ClaimStatus = (typeof CLAIM_STATUSES)[number]

export const STATUS_LABEL: Record<ClaimStatus, string> = {
  recibido: "Recibido",
  en_revision: "En revisión",
  respondido: "Respondido",
  cerrado: "Cerrado",
}

export const isClaimStatus = (value: string): value is ClaimStatus =>
  (CLAIM_STATUSES as readonly string[]).includes(value)

/** Razón social que figura en la hoja y en la respuesta */
export const PROVIDER_NAME = "ARMANDO HOTELES S.A.C."
export const PROVIDER_RUC = "20603063008"

type ClaimMeta = {
  guardianName?: string
  documentNumber?: string
  address?: string
  contractedItemType?: string
  itemDescription?: string
  requestType?: string
  claimTitle?: string
  claimedAmount?: string
  consumerRequest?: string
}

type CaseRow = {
  status: ClaimStatus
  response_body: string | null
  response_sent_at: string | null
  response_sent_by: string | null
  response_sent_to: string | null
  response_message_id: string | null
  updated_at: string
}

type SubmissionRow = {
  id: string
  created_at: string
  name: string
  email: string
  phone: string | null
  message: string | null
  lang: string | null
  email_sent: boolean
  claim_number: number | null
  meta: ClaimMeta
  claim_cases: CaseRow | CaseRow[] | null
}

export type ClaimEvent = {
  id: number
  created_at: string
  actor: string
  kind: "estado" | "nota" | "respuesta"
  body: string | null
  meta: Record<string, unknown>
}

export type Claim = {
  id: string
  sheet: string
  createdAt: string
  lang: "es" | "en"
  consumer: {
    name: string
    email: string
    phone: string
    document: string
    address: string
    guardian: string
  }
  item: { type: string; description: string }
  requestType: string
  title: string
  description: string
  claimedAmount: string
  consumerRequest: string
  noticeSent: boolean
  status: ClaimStatus
  response: {
    body: string
    sentAt: string
    sentBy: string
    sentTo: string
    messageId: string
  } | null
  due: CivilDate
  /** Días hábiles hasta el vencimiento; negativo = vencido */
  daysLeft: number
  /** Ya respondido o cerrado: el plazo deja de importar */
  done: boolean
}

export const formatSheet = (n: number | null) => (n ? `N-${String(n).padStart(6, "0")}` : "—")

const SELECT =
  "id,created_at,name,email,phone,message,lang,email_sent,claim_number,meta," +
  "claim_cases(status,response_body,response_sent_at,response_sent_by,response_sent_to,response_message_id,updated_at)"

function toClaim(row: SubmissionRow): Claim {
  const c = Array.isArray(row.claim_cases) ? row.claim_cases[0] ?? null : row.claim_cases
  const status: ClaimStatus = c?.status ?? "recibido"
  const due = addBusinessDays(limaDate(new Date(row.created_at)), CLAIM_DEADLINE_DAYS)
  const m = row.meta ?? {}
  return {
    id: row.id,
    sheet: formatSheet(row.claim_number),
    createdAt: row.created_at,
    lang: row.lang === "en" ? "en" : "es",
    consumer: {
      name: row.name,
      email: row.email,
      phone: row.phone ?? "",
      document: m.documentNumber ?? "",
      address: m.address ?? "",
      guardian: m.guardianName ?? "",
    },
    item: { type: m.contractedItemType ?? "", description: m.itemDescription ?? "" },
    requestType: m.requestType ?? "",
    title: m.claimTitle ?? "",
    description: row.message ?? "",
    claimedAmount: m.claimedAmount ? `S/ ${m.claimedAmount}` : "",
    consumerRequest: m.consumerRequest ?? "",
    noticeSent: row.email_sent,
    status,
    response:
      c?.response_sent_at && c.response_body
        ? {
            body: c.response_body,
            sentAt: c.response_sent_at,
            sentBy: c.response_sent_by ?? "",
            sentTo: c.response_sent_to ?? "",
            messageId: c.response_message_id ?? "",
          }
        : null,
    due,
    daysLeft: businessDaysUntil(limaDate(new Date()), due),
    done: status === "respondido" || status === "cerrado",
  }
}

export async function listClaims(): Promise<Claim[]> {
  const rows = await db<SubmissionRow[]>(
    "GET",
    `form_submissions?select=${SELECT}&form=eq.reclamaciones&order=created_at.desc&limit=1000`
  )
  return (rows ?? []).map(toClaim)
}

export async function getClaim(id: string): Promise<Claim | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const rows = await db<SubmissionRow[]>(
    "GET",
    `form_submissions?select=${SELECT}&form=eq.reclamaciones&id=eq.${q(id)}&limit=1`
  )
  return rows?.[0] ? toClaim(rows[0]) : null
}

export async function getClaimEvents(id: string): Promise<ClaimEvent[]> {
  const rows = await db<ClaimEvent[]>(
    "GET",
    `claim_events?select=id,created_at,actor,kind,body,meta&submission_id=eq.${q(id)}&order=created_at.asc`
  )
  return rows ?? []
}

async function upsertCase(id: string, fields: Partial<CaseRow>) {
  await db(
    "POST",
    "claim_cases?on_conflict=submission_id",
    { submission_id: id, ...fields, updated_at: new Date().toISOString() },
    "resolution=merge-duplicates,return=minimal"
  )
}

async function addEvent(
  id: string,
  actor: string,
  kind: ClaimEvent["kind"],
  body: string | null,
  meta: Record<string, unknown> = {}
) {
  await db("POST", "claim_events", { submission_id: id, actor, kind, body, meta }, "return=minimal")
}

export async function changeStatus(claim: Claim, status: ClaimStatus, actor: string) {
  if (claim.status === status) return
  // "Respondido" solo lo pone el envío de la respuesta, que deja la prueba
  if (status === "respondido" && !claim.response) {
    throw new Error("Para marcar como respondido hay que enviar la respuesta desde el panel.")
  }
  await upsertCase(claim.id, { status })
  await addEvent(claim.id, actor, "estado", null, { from: claim.status, to: status })
}

export async function addNote(claimId: string, actor: string, body: string) {
  await addEvent(claimId, actor, "nota", body)
}

/**
 * Destino real de la respuesta. Fuera de producción NUNCA se escribe al
 * consumidor: va a CLAIMS_RESPONSE_TEST_TO, y si no está definida no se envía.
 * Así se puede probar en local contra la base de datos real sin riesgo.
 */
export function responseRecipient(claim: Claim): string | null {
  if (process.env.VERCEL_ENV === "production") return claim.consumer.email
  return process.env.CLAIMS_RESPONSE_TEST_TO?.trim() || null
}

function responseEmail(claim: Claim, body: string) {
  const en = claim.lang === "en"
  const isComplaint = claim.requestType === "Queja"
  const created = new Intl.DateTimeFormat(en ? "en-US" : "es-PE", {
    dateStyle: "long",
    timeZone: "America/Lima",
  }).format(new Date(claim.createdAt))

  const title = en
    ? `Response to your ${isComplaint ? "complaint" : "claim"}`
    : `Respuesta a tu ${isComplaint ? "queja" : "reclamo"}`

  return {
    subject: `${title} — ${en ? "Sheet" : "Hoja"} ${claim.sheet}`,
    ...renderEmail({
      title,
      subtitle: `${en ? "Sheet number" : "N.º de hoja"}: <strong>${claim.sheet}</strong>`,
      rows: [
        [en ? "Filed on" : "Fecha de registro", created],
        [en ? "Subject" : "Asunto", claim.title],
        [en ? "Consumer" : "Consumidor", claim.consumer.name],
      ],
      message: { label: en ? "Our response" : "Nuestra respuesta", value: body },
      footer: `${PROVIDER_NAME} · RUC ${PROVIDER_RUC}<br>${contactFooter(claim.lang)}`,
    }),
  }
}

export type SendResult = { ok: true } | { ok: false; error: string }

export async function sendResponse(claim: Claim, body: string, actor: string): Promise<SendResult> {
  if (claim.response) return { ok: false, error: "Esta hoja ya tiene una respuesta enviada." }
  if (body.trim().length < 20) return { ok: false, error: "La respuesta es demasiado corta." }

  const to = responseRecipient(claim)
  if (!to) {
    return {
      ok: false,
      error: "Fuera de producción la respuesta no se envía al consumidor. Define CLAIMS_RESPONSE_TEST_TO en .env.local para probar.",
    }
  }

  const hotelMailbox = recipientFor("reclamaciones")
  const email = responseEmail(claim, body.trim())
  const sent = await sendMail({
    to,
    // Copia en el buzón del hotel: queda constancia también fuera del panel
    bcc: hotelMailbox,
    replyTo: { email: hotelMailbox, name: "Hotel Humano" },
    subject: email.subject,
    text: email.text,
    html: email.html,
  })

  if (!sent.ok) {
    return {
      ok: false,
      error:
        sent.reason === "not_configured"
          ? "El correo no está configurado (Mailjet)."
          : "Mailjet no aceptó el envío. No se registró la respuesta; inténtalo de nuevo.",
    }
  }

  const sentAt = new Date().toISOString()
  await upsertCase(claim.id, {
    status: "respondido",
    response_body: body.trim(),
    response_sent_at: sentAt,
    response_sent_by: actor,
    response_sent_to: to,
    response_message_id: sent.messageId ?? null,
  })
  await addEvent(claim.id, actor, "respuesta", body.trim(), {
    to,
    messageId: sent.messageId ?? null,
    from: claim.status,
  })
  return { ok: true }
}

/** Hojas sin responder que vencen en `withinDays` días hábiles o ya vencieron */
export function claimsNeedingAttention(claims: Claim[], withinDays = 5): Claim[] {
  return claims
    .filter((c) => !c.done && c.daysLeft <= withinDays)
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

export function formatCivil(c: CivilDate): string {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(Date.UTC(c.y, c.m - 1, c.d))
  )
}
