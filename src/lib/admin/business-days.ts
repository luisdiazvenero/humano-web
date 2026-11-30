/**
 * Días hábiles en Perú, para el plazo legal del libro de reclamaciones:
 * 15 días hábiles improrrogables (Ley 31435). No cuentan sábados, domingos
 * ni feriados nacionales.
 *
 * Los "días no laborables" que decreta el Gobierno para el sector público no
 * son feriados y no se descuentan aquí. Si se añade un feriado nuevo por ley,
 * va en FIXED_HOLIDAYS.
 */

const LIMA_TZ = "America/Lima"

// Feriados nacionales de fecha fija (MM-DD)
const FIXED_HOLIDAYS = new Set([
  "01-01", // Año Nuevo
  "05-01", // Día del Trabajo
  "06-07", // Batalla de Arica y Día de la Bandera
  "06-29", // San Pedro y San Pablo
  "07-23", // Día de la Fuerza Aérea del Perú
  "07-28", // Fiestas Patrias
  "07-29", // Fiestas Patrias
  "08-06", // Batalla de Junín
  "08-30", // Santa Rosa de Lima
  "10-08", // Combate de Angamos
  "11-01", // Todos los Santos
  "12-08", // Inmaculada Concepción
  "12-09", // Batalla de Ayacucho
  "12-25", // Navidad
])

/** Fecha civil en Lima, sin hora: { y, m, d } */
export type CivilDate = { y: number; m: number; d: number }

export function limaDate(date: Date): CivilDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LIMA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value)
  return { y: get("year"), m: get("month"), d: get("day") }
}

// Domingo de Pascua (algoritmo anónimo gregoriano)
function easter(year: number): CivilDate {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return { y: year, m: month, d: day }
}

const toUtc = (c: CivilDate) => new Date(Date.UTC(c.y, c.m - 1, c.d))
const fromUtc = (d: Date): CivilDate => ({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() })
const pad = (n: number) => String(n).padStart(2, "0")
export const civilKey = (c: CivilDate) => `${c.y}-${pad(c.m)}-${pad(c.d)}`

function addDays(c: CivilDate, days: number): CivilDate {
  const d = toUtc(c)
  d.setUTCDate(d.getUTCDate() + days)
  return fromUtc(d)
}

export function isBusinessDay(c: CivilDate): boolean {
  const weekday = toUtc(c).getUTCDay()
  if (weekday === 0 || weekday === 6) return false
  if (FIXED_HOLIDAYS.has(`${pad(c.m)}-${pad(c.d)}`)) return false
  const sunday = easter(c.y)
  const key = civilKey(c)
  // Jueves y Viernes Santo
  if (key === civilKey(addDays(sunday, -3)) || key === civilKey(addDays(sunday, -2))) return false
  return true
}

/**
 * Fecha límite de respuesta: el día hábil número `days` contado desde el día
 * siguiente al registro (el día de presentación no cuenta).
 */
export function addBusinessDays(start: CivilDate, days: number): CivilDate {
  let current = start
  let counted = 0
  while (counted < days) {
    current = addDays(current, 1)
    if (isBusinessDay(current)) counted += 1
  }
  return current
}

/**
 * Días hábiles que quedan desde hoy hasta la fecha límite, incluida.
 * 0 = vence hoy; negativo = vencido hace N días hábiles.
 */
export function businessDaysUntil(today: CivilDate, due: CivilDate): number {
  const todayKey = civilKey(today)
  const dueKey = civilKey(due)
  if (todayKey === dueKey) return 0
  const forward = todayKey < dueKey
  let current = today
  let count = 0
  while (civilKey(current) !== dueKey) {
    current = addDays(current, forward ? 1 : -1)
    if (isBusinessDay(current)) count += 1
  }
  return forward ? count : -count
}

export const CLAIM_DEADLINE_DAYS = 15
