import type { CivilDate } from "@/lib/admin/business-days"

/**
 * Tipos y etiquetas del libro de reclamaciones que también usa el navegador
 * (tabla de la bandeja). Sin acceso a base de datos ni a correo.
 */

export const CLAIM_STATUSES = ["recibido", "en_revision", "respondido", "cerrado"] as const
export type ClaimStatus = (typeof CLAIM_STATUSES)[number]

export const STATUS_LABEL: Record<ClaimStatus, string> = {
  recibido: "Pendiente",
  en_revision: "En revisión",
  respondido: "Respondido",
  cerrado: "Cerrado",
}

export const isClaimStatus = (value: string): value is ClaimStatus =>
  (CLAIM_STATUSES as readonly string[]).includes(value)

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

export function formatCivil(c: CivilDate): string {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(Date.UTC(c.y, c.m - 1, c.d))
  )
}

/** Vistas de la bandeja (menú lateral y filtro de estado) */
export const CLAIM_VIEWS = {
  todas: { label: "Todas", filter: () => true },
  pendientes: { label: "Pendientes", filter: (c: Claim) => !c.done },
  respondidas: { label: "Respondidas", filter: (c: Claim) => c.status === "respondido" },
  cerradas: { label: "Cerradas", filter: (c: Claim) => c.status === "cerrado" },
} as const
export type ClaimView = keyof typeof CLAIM_VIEWS

