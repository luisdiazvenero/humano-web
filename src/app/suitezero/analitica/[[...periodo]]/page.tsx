import Link from "next/link"
import {
  Bot,
  CalendarCheck,
  ExternalLink,
  Eye,
  Mail,
  MessageCircle,
  MousePointerClick,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react"

import { requireAdmin } from "@/lib/admin/auth"
import { adminHref } from "@/lib/admin/config"
import { analyticsSummary, ga4Configured, type PeriodSummary } from "@/lib/admin/ga4"
import { notFound } from "next/navigation"

import { Notice, PageHeader, StatCard } from "../../ui"
import { UsersChart } from "../UsersChart"

const PERIODS = [7, 28, 90] as const
const CONTROL_ROOM_URL = "https://humano-control-room.vercel.app/"

const int = (n: number) => Math.round(n).toLocaleString("es-PE")
const pct = (n: number) => `${(n * 100).toLocaleString("es-PE", { maximumFractionDigits: 1 })}%`
const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`)
  )

// /analitica = 28 días; /analitica/7-dias y /analitica/90-dias
const periodPath = (p: number) => (p === 28 ? "/analitica" : `/analitica/${p}-dias`)

export default async function AnalyticsPage({ params }: { params: Promise<{ periodo?: string[] }> }) {
  await requireAdmin()
  const { periodo } = await params
  const days = periodo ? PERIODS.find((p) => periodo.length === 1 && periodo[0] === `${p}-dias` && p !== 28) : 28
  if (!days) notFound()

  const selector = (
    <div className="inline-flex rounded-lg border border-[#E6E2D7] bg-white p-1 text-[13px] font-medium">
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={adminHref(periodPath(p))}
          className={`rounded-md px-3 py-1.5 ${p === days ? "bg-[#003744] text-white" : "text-[#3A4A55] hover:bg-[#F4EFDC]"}`}
        >
          {p} días
        </Link>
      ))}
    </div>
  )

  if (!ga4Configured()) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Analítica" title="Resumen de la web" />
        <Notice tone="error">
          Google Analytics no está configurado. Faltan GA4_PROPERTY_ID, GA4_CLIENT_EMAIL y GA4_PRIVATE_KEY (las mismas del
          Control Room).
        </Notice>
      </div>
    )
  }

  let data: Awaited<ReturnType<typeof analyticsSummary>> = null
  let error = ""
  try {
    data = await analyticsSummary(days)
  } catch (e) {
    console.error("[suitezero] GA4", e)
    error = e instanceof Error ? e.message : "Error desconocido"
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader eyebrow="Analítica" title="Resumen de la web" action={selector} />
        <Notice tone="error">No se pudieron leer los datos de Google Analytics. {error}</Notice>
      </div>
    )
  }

  const A = data.current
  const B = data.previous

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analítica"
        title="Resumen de la web"
        description={`${fmtDate(data.start)} – ${fmtDate(data.end)} · comparado con los ${days} días anteriores`}
        action={selector}
      />

      <div className="grid gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4">
        <StatCard icon={<Eye className="h-5 w-5" />} label="Usuarios" value={int(A.users)} footer={<Delta a={A.users} b={B.users} />} />
        <StatCard
          icon={<MousePointerClick className="h-5 w-5" />}
          label="Sesiones"
          value={int(A.sessions)}
          footer={<Delta a={A.sessions} b={B.sessions} />}
        />
        <StatCard
          icon={<Target className="h-5 w-5" />}
          label="Engagement"
          value={pct(A.engagementRate)}
          footer={<Delta a={A.engagementRate} b={B.engagementRate} />}
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label={`Conversión · ${int(A.goals)} goals`}
          value={pct(A.conversion)}
          footer={<Delta a={A.conversion} b={B.conversion} />}
        />
        <StatCard
          icon={<CalendarCheck className="h-5 w-5" />}
          label="Clics en Reservar"
          value={int(A.reservar)}
          footer={<Delta a={A.reservar} b={B.reservar} />}
        />
        <StatCard
          icon={<MessageCircle className="h-5 w-5" />}
          label="Clics en WhatsApp"
          value={int(A.whatsapp)}
          footer={<Delta a={A.whatsapp} b={B.whatsapp} />}
        />
        <StatCard
          icon={<Mail className="h-5 w-5" />}
          label="Formularios enviados"
          value={int(A.formularios)}
          footer={<Delta a={A.formularios} b={B.formularios} />}
        />
        <StatCard
          icon={<Bot className="h-5 w-5" />}
          label="Usuarios del Concierge"
          value={int(A.conciergeUsers)}
          footer={<Delta a={A.conciergeUsers} b={B.conciergeUsers} />}
        />
      </div>

      <Panel title="Usuarios por día" subtitle="Personas únicas que visitaron la web cada día">
        <UsersChart data={A.daily} />
      </Panel>

      <div className="grid gap-4 md:gap-6 xl:grid-cols-3">
        {A.funnels.map((f) => (
          <Funnel key={f.title} funnel={f} />
        ))}
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <Panel title="Canales" subtitle="Usuarios por canal de llegada">
          <BarList items={A.channels} />
        </Panel>
        <Panel title="Países" subtitle="Usuarios por país">
          <BarList items={A.countries} />
        </Panel>
      </div>

      <p className="text-[13px] text-[#6B7785]">
        Datos de Google Analytics, actualizados cada 10 minutos. Para el análisis completo (secciones, habitaciones,
        servicios, Concierge):{" "}
        <a href={CONTROL_ROOM_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-[#003744] underline underline-offset-4">
          abrir el Control Room <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </p>
    </div>
  )
}

/** Variación frente al período anterior; sin dato anterior no se compara */
function Delta({ a, b }: { a: number; b: number }) {
  if (!b) return <span>Sin datos del período anterior</span>
  const change = (a - b) / b
  const up = change >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
          up ? "bg-[#E1F4E5] text-[#15803D]" : "bg-[#FCE7E7] text-[#B91C1C]"
        }`}
      >
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {up ? "+" : "−"}
        {Math.abs(change * 100).toLocaleString("es-PE", { maximumFractionDigits: 1 })}%
      </span>
      vs. período anterior
    </span>
  )
}

function Panel({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E6E2D7] bg-white p-5 md:p-6">
      <h2 className="text-[16px] font-semibold text-[#00222B]">{title}</h2>
      {subtitle ? <p className="mt-0.5 text-[13px] text-[#6B7785]">{subtitle}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  )
}

/** Barras horizontales de una sola serie, con el valor escrito al lado */
function BarList({ items }: { items: Array<{ label: string; value: number }> }) {
  if (items.length === 0) return <p className="text-[14px] text-[#6B7785]">Sin datos.</p>
  const max = Math.max(...items.map((i) => i.value)) || 1
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label} title={`${item.label}: ${int(item.value)} usuarios`}>
          <div className="flex items-baseline justify-between text-[13px]">
            <span className="text-[#3A4A55]">{item.label}</span>
            <span className="font-semibold tabular-nums text-[#00222B]">{int(item.value)}</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-[#F4EFDC]">
            <div className="h-2 rounded-full bg-[#003744]" style={{ width: `${Math.max(2, (item.value / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function Funnel({ funnel }: { funnel: PeriodSummary["funnels"][number] }) {
  const first = funnel.steps[0]?.value ?? 0
  const last = funnel.steps[funnel.steps.length - 1]?.value ?? 0
  const rate = first ? last / first : 0
  const max = Math.max(...funnel.steps.map((s) => s.value)) || 1

  return (
    <section className="rounded-2xl border border-[#E6E2D7] bg-white p-5 md:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[#00222B]">Embudo · {funnel.title}</h2>
          <p className="mt-0.5 text-[13px] text-[#6B7785]">{funnel.note}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#FFF1CF] px-2.5 py-1 text-[12px] font-semibold text-[#00222B]" title={`${int(last)} de ${int(first)}`}>
          {pct(rate)} convierte
        </span>
      </div>
      <ol className="mt-5 space-y-4">
        {funnel.steps.map((step, i) => {
          const prev = i > 0 ? funnel.steps[i - 1].value : 0
          return (
            <li key={step.label} title={`${step.label}: ${int(step.value)}`}>
              <div className="flex items-baseline justify-between text-[13px]">
                <span className="text-[#3A4A55]">{step.label}</span>
                <span className="tabular-nums">
                  <span className="font-semibold text-[#00222B]">{int(step.value)}</span>
                  {i > 0 && prev ? <span className="ml-2 text-[#6B7785]">{pct(step.value / prev)} del paso anterior</span> : null}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 rounded-full bg-[#F4EFDC]">
                <div className="h-2.5 rounded-full bg-[#003744]" style={{ width: `${Math.max(2, (step.value / max) * 100)}%` }} />
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
