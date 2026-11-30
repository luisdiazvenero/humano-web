import { STATUS_LABEL, formatCivil, type Claim, type ClaimStatus } from "@/lib/admin/claims"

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
