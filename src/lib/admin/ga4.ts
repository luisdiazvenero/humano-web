import { createSign } from "node:crypto"

/**
 * Resumen de Google Analytics 4 para /suitezero/analitica.
 *
 * Versión resumida del Control Room (repo humano-control-room): mismas
 * definiciones de métricas, pero solo el resumen ejecutivo. Habla con la
 * GA4 Data API por REST, sin dependencias: firma un JWT de la cuenta de
 * servicio con node:crypto y lo cambia por un token de acceso.
 *
 * Variables de entorno (las mismas del Control Room):
 *  - GA4_PROPERTY_ID   id numérico de la propiedad
 *  - GA4_CLIENT_EMAIL  correo de la cuenta de servicio
 *  - GA4_PRIVATE_KEY   private_key del JSON, con los \n escapados
 */

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly"
const TOKEN_URL = "https://oauth2.googleapis.com/token"
const CACHE_MS = 10 * 60_000

type Credentials = { propertyId: string; email: string; key: string }

function credentials(): Credentials | null {
  const propertyId = process.env.GA4_PROPERTY_ID?.trim()
  const email = process.env.GA4_CLIENT_EMAIL?.trim()
  const key = (process.env.GA4_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim()
  if (!propertyId || !email || !key) return null
  return { propertyId, email, key }
}

export const ga4Configured = () => credentials() !== null

// --- Token de acceso ----------------------------------------------------------

let cachedToken: { value: string; expires: number } | null = null

async function accessToken(c: Credentials): Promise<string> {
  if (cachedToken && cachedToken.expires > Date.now() + 60_000) return cachedToken.value

  const now = Math.floor(Date.now() / 1000)
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url")
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: c.email,
    scope: SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`
  const signature = createSign("RSA-SHA256").update(unsigned).sign(c.key, "base64url")

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`Google rechazó la cuenta de servicio (${response.status})`)
  const data = (await response.json()) as { access_token: string; expires_in: number }
  cachedToken = { value: data.access_token, expires: Date.now() + data.expires_in * 1000 }
  return data.access_token
}

// --- Informes -----------------------------------------------------------------

type Row = { dimensionValues?: Array<{ value: string }>; metricValues?: Array<{ value: string }> }
type Report = { rows?: Row[] }
type Request = Record<string, unknown>

async function batch(c: Credentials, requests: Request[]): Promise<Report[]> {
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${c.propertyId}:batchRunReports`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${await accessToken(c)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ requests }),
      cache: "no-store",
    }
  )
  if (!response.ok) {
    const detail = await response.text()
    throw new Error(`GA4 respondió ${response.status}: ${detail.slice(0, 300)}`)
  }
  const data = (await response.json()) as { reports?: Report[] }
  return data.reports ?? []
}

const num = (v?: string) => Number(v ?? 0) || 0
const firstMetric = (r?: Report) => num(r?.rows?.[0]?.metricValues?.[0]?.value)
const pairs = (r?: Report) =>
  (r?.rows ?? []).map((row) => ({
    label: row.dimensionValues?.[0]?.value ?? "(n/d)",
    value: num(row.metricValues?.[0]?.value),
  }))

const pathRegex = (value: string) => ({
  dimensionFilter: {
    filter: { fieldName: "pagePath", stringFilter: { matchType: "PARTIAL_REGEXP", value } },
  },
})

const ROOM_PAGES =
  "(habitaciones|/rooms|superior-king|superior-double|deluxe-king|accesible-room|family-room|family-deluxe|junior-suite|signature-suite)"

// --- Traducciones (las del Control Room) ----------------------------------------

const CHANNELS: Record<string, string> = {
  Direct: "Directo", "Organic Search": "Orgánico", "Organic Social": "Social orgánico",
  "Paid Search": "Paid", "Paid Social": "Paid social", Referral: "Referral", Email: "Email",
  Display: "Display", Unassigned: "Sin asignar", "Organic Shopping": "Shopping orgánico",
  "Cross-network": "Cross-network",
}
const COUNTRIES: Record<string, string> = {
  Peru: "Perú", "United States": "EE.UU.", Brazil: "Brasil", Spain: "España", Mexico: "México",
  France: "Francia", Germany: "Alemania", Italy: "Italia", "United Kingdom": "Reino Unido",
  Canada: "Canadá", Netherlands: "Países Bajos", Japan: "Japón", Panama: "Panamá",
  Switzerland: "Suiza", Belgium: "Bélgica", Ireland: "Irlanda", "(not set)": "Sin determinar",
}

// --- Resumen de un período --------------------------------------------------------

export type FunnelStep = { label: string; value: number }

export type PeriodSummary = {
  users: number
  newUsers: number
  sessions: number
  engagementRate: number
  engagedSessions: number
  conversion: number
  goals: number
  reservar: number
  whatsapp: number
  formularios: number
  formulariosIniciados: number
  conciergeUsers: number
  daily: Array<{ date: string; users: number }>
  channels: Array<{ label: string; value: number }>
  countries: Array<{ label: string; value: number }>
  funnels: Array<{ title: string; note: string; steps: FunnelStep[] }>
}

async function summarize(c: Credentials, startDate: string, endDate: string): Promise<PeriodSummary> {
  const dateRanges = [{ startDate, endDate }]
  const users = [{ name: "totalUsers" }]

  const [[totals, daily, events, channels, countries], [outbound, concierge, rooms, eventos, restaurantes]] =
    await Promise.all([
      batch(c, [
        {
          dateRanges,
          metrics: [
            { name: "totalUsers" }, { name: "newUsers" }, { name: "sessions" },
            { name: "engagementRate" }, { name: "engagedSessions" },
          ],
        },
        { dateRanges, dimensions: [{ name: "date" }], metrics: users, orderBys: [{ dimension: { dimensionName: "date" } }], limit: 400 },
        { dateRanges, dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], limit: 200 },
        { dateRanges, dimensions: [{ name: "sessionDefaultChannelGroup" }], metrics: users, orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }], limit: 8 },
        { dateRanges, dimensions: [{ name: "country" }], metrics: users, orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }], limit: 6 },
      ]),
      batch(c, [
        {
          dateRanges,
          dimensions: [{ name: "linkUrl" }],
          metrics: [{ name: "eventCount" }],
          dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: "click" } } },
          limit: 200,
        },
        { dateRanges, metrics: users, ...pathRegex("(conserje|concierge)") },
        { dateRanges, metrics: users, ...pathRegex(ROOM_PAGES) },
        { dateRanges, metrics: users, ...pathRegex("(eventos|/events)") },
        { dateRanges, metrics: users, ...pathRegex("(restaurante|restaurant)") },
      ]),
    ])

  const t = (totals.rows?.[0]?.metricValues ?? []).map((v) => num(v.value))
  const [totalUsers = 0, newUsers = 0, sessions = 0, engagementRate = 0, engagedSessions = 0] = t

  const ev: Record<string, number> = {}
  for (const { label, value } of pairs(events)) ev[label] = value
  const e = (name: string) => ev[name] ?? 0

  // Clics salientes por destino: solo sirven para el histórico de restaurantes
  const links = pairs(outbound)
  const sumLinks = (re: RegExp) => links.reduce((a, l) => a + (re.test(l.label) ? l.value : 0), 0)

  // Hasta sep-2026 el "Reservar" de los restaurantes disparaba el evento de
  // WhatsApp; si ya existe web_restaurant_reserve_click en el rango, los
  // eventos están separados. Misma regla que el Control Room (js/ga4.js).
  const separado = e("web_restaurant_reserve_click") > 0
  const restauranteReserva = separado ? e("web_restaurant_reserve_click") : sumLinks(/mesa247/i)
  const whatsappRestaurante = separado
    ? e("web_restaurant_whatsapp_click")
    : Math.max(0, sumLinks(/wa\.me|wa\.link|whatsapp\.com/i) - e("web_event_whatsapp_click"))

  const reservar = e("web_reserve_click") + e("web_room_reserve_click")
  const whatsapp = whatsappRestaurante + e("web_event_whatsapp_click")
  const formularios = e("web_contact_sent") + e("web_event_quote_sent") + e("web_claims_sent")
  const verCarta = e("web_restaurant_menu_click") + e("web_facility_menu_click")
  const goals = reservar + restauranteReserva + whatsapp + formularios + verCarta + e("web_service_cta_click")

  return {
    users: totalUsers,
    newUsers,
    sessions,
    engagementRate,
    engagedSessions,
    goals,
    conversion: totalUsers ? goals / totalUsers : 0,
    reservar,
    whatsapp,
    formularios,
    formulariosIniciados: e("form_start"),
    conciergeUsers: firstMetric(concierge),
    daily: (daily.rows ?? []).map((row) => {
      const d = row.dimensionValues?.[0]?.value ?? ""
      return { date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`, users: num(row.metricValues?.[0]?.value) }
    }),
    channels: pairs(channels).map((x) => ({ label: CHANNELS[x.label] ?? x.label, value: x.value })),
    countries: pairs(countries).map((x) => ({ label: COUNTRIES[x.label] ?? x.label, value: x.value })),
    funnels: [
      {
        title: "Habitaciones",
        note: "El clic en Reservar sale al motor de Marriott.",
        steps: [
          { label: "Usuarios", value: totalUsers },
          { label: "Exploran habitaciones", value: firstMetric(rooms) },
          { label: "Clic en Reservar", value: reservar },
        ],
      },
      {
        title: "Eventos",
        note: "Cotizador propio y WhatsApp de eventos.",
        steps: [
          { label: "Visitan Eventos", value: firstMetric(eventos) },
          { label: "Abren el cotizador", value: e("web_event_quote_open") },
          { label: "Cotizan o WhatsApp", value: e("web_event_quote_sent") + e("web_event_whatsapp_click") },
        ],
      },
      {
        title: "Restaurantes",
        note: "Entrañable y Café de Lima: mesa247 y WhatsApp.",
        steps: [
          { label: "Visitan restaurantes", value: firstMetric(restaurantes) },
          { label: "Ven la carta", value: e("web_restaurant_menu_click") },
          { label: "Reservan o WhatsApp", value: restauranteReserva + whatsappRestaurante },
        ],
      },
    ],
  }
}

// --- Período actual y anterior -------------------------------------------------------

export type AnalyticsSummary = {
  days: number
  start: string
  end: string
  current: PeriodSummary
  previous: PeriodSummary
}

const ymd = (d: Date) => d.toISOString().slice(0, 10)

function limaYesterday(): Date {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date())
  const d = new Date(`${today}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d
}

const cache = new Map<number, { at: number; data: AnalyticsSummary }>()

/**
 * Resumen de los últimos `days` días completos (hasta ayer, hora de Lima) y del
 * período anterior de la misma duración, para comparar. Cacheado 10 minutos.
 */
export async function analyticsSummary(days: number): Promise<AnalyticsSummary | null> {
  const c = credentials()
  if (!c) return null

  const hit = cache.get(days)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data

  const end = limaYesterday()
  const start = new Date(end)
  start.setUTCDate(start.getUTCDate() - (days - 1))
  const prevEnd = new Date(start)
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1)
  const prevStart = new Date(prevEnd)
  prevStart.setUTCDate(prevStart.getUTCDate() - (days - 1))

  const [current, previous] = await Promise.all([
    summarize(c, ymd(start), ymd(end)),
    summarize(c, ymd(prevStart), ymd(prevEnd)),
  ])
  const data = { days, start: ymd(start), end: ymd(end), current, previous }
  cache.set(days, { at: Date.now(), data })
  return data
}
