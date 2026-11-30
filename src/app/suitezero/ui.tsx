import { STATUS_LABEL, formatCivil, type Claim, type ClaimStatus } from "@/lib/admin/claims-shared"

const STATUS_STYLE: Record<ClaimStatus, string> = {
  recibido: "bg-[#fff1cf] text-[#7a5300]",
  en_revision: "bg-[#e3eefc] text-[#1c4f8a]",
  respondido: "bg-[#e2f2e6] text-[#23633a]",
  cerrado: "bg-[rgba(0,48,53,0.08)] text-[var(--color-azul-rgb)]/70",
}

export function StatusBadge({ status }: { status: ClaimStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  )
}

/** Plazo legal: verde con margen, ámbar a 5 días o menos, rojo vencido */
export function DeadlineBadge({ claim }: { claim: Claim }) {
  if (claim.done) {
    return <span className="text-[13px] text-[var(--color-azul-rgb)]/50">—</span>
  }
  const { daysLeft } = claim
  const tone =
    daysLeft < 0
      ? "bg-[#a13b2f] text-white"
      : daysLeft <= 5
        ? "bg-[#fde3cf] text-[#8a3d00]"
        : "bg-[#e2f2e6] text-[#23633a]"
  const label =
    daysLeft < 0
      ? `Vencido (${-daysLeft} d. háb.)`
      : daysLeft === 0
        ? "Vence hoy"
        : `${daysLeft} d. háb.`
  return (
    <span className="inline-flex flex-col">
      <span className={`inline-block w-fit whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${tone}`}>{label}</span>
      <span className="mt-0.5 text-[12px] text-[var(--color-azul-rgb)]/55">{formatCivil(claim.due)}</span>
    </span>
  )
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Lima",
  }).format(new Date(iso))
}

export function Notice({ tone, children }: { tone: "ok" | "error"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-[12px] border border-[#a13b2f]/25 bg-[#a13b2f]/8 px-4 py-3 text-[14px] text-[#8d3327]"
          : "rounded-[12px] border border-[#23633a]/25 bg-[#e2f2e6] px-4 py-3 text-[14px] text-[#23633a]"
      }
    >
      {children}
    </p>
  )
}

/** Tarjeta centrada de las pantallas de acceso */
export function AuthCard({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-[420px] space-y-5 rounded-[20px] border border-[rgba(0,48,53,0.12)] bg-white p-8">
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG local, sin optimizar */}
      <img src="/logo-humano-hotel.svg" alt="Hotel Humano" width={104} height={90} className="mx-auto mb-2 h-auto w-[104px]" />
      {title ? <h1 className="text-center text-[20px] font-bold">{title}</h1> : null}
      {children}
    </div>
  )
}

export function Field({
  label,
  ...input
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-2 block text-[13px] font-semibold">{label}</span>
      <input
        required
        {...input}
        className="h-11 w-full rounded-[12px] border border-[rgba(0,48,53,0.22)] px-3 text-[15px] outline-none focus:border-[rgba(0,48,53,0.5)]"
      />
    </label>
  )
}

export function SubmitButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="submit" className="cursor-pointer h-11 w-full rounded-full bg-[var(--color-azul-rgb)] text-[14px] font-semibold text-white hover:bg-[#00262a]">
      {children}
    </button>
  )
}

/** Cabecera de cada página del panel */
export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-[#6B7785]">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-[26px] font-bold leading-tight text-[#00222B]">{title}</h1>
        {description ? <p className="mt-1 text-[14px] text-[#6B7785]">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

/** Tarjeta de indicador: icono a la izquierda, etiqueta y valor a la derecha */
export function StatCard({
  icon,
  label,
  value,
  tone,
  footer,
}: {
  icon: React.ReactNode
  label: string
  value: React.ReactNode
  tone?: "warn" | "danger"
  footer?: React.ReactNode
}) {
  const iconTone =
    tone === "danger" ? "bg-[#FCE7E7] text-[#B91C1C]" : tone === "warn" ? "bg-[#FFF1CF] text-[#8a5a00]" : "bg-[#DBE7EA] text-[#003744]"
  const valueTone = tone === "danger" ? "text-[#B91C1C]" : "text-[#00222B]"
  return (
    <div className="rounded-2xl border border-[#E6E2D7] bg-white p-4 md:p-5">
      <div className="flex items-center gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>{icon}</span>
        <div className="min-w-0">
          <p className="truncate text-[13px] text-[#6B7785]">{label}</p>
          <p className={`mt-0.5 text-[24px] font-bold leading-tight ${valueTone}`}>{value}</p>
        </div>
      </div>
      {footer ? <div className="mt-3 text-[12px] text-[#6B7785]">{footer}</div> : null}
    </div>
  )
}
