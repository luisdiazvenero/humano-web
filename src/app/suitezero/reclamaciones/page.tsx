import Link from "next/link"

import { requireAdmin } from "@/lib/admin/auth"
import { listClaims, type Claim } from "@/lib/admin/claims"
import { adminHref } from "@/lib/admin/config"
import { DeadlineBadge, Notice, StatusBadge, formatDateTime } from "../ui"

const VIEWS = {
  pendientes: { label: "Pendientes", filter: (c: Claim) => !c.done },
  respondidas: { label: "Respondidas", filter: (c: Claim) => c.status === "respondido" },
  cerradas: { label: "Cerradas", filter: (c: Claim) => c.status === "cerrado" },
  todas: { label: "Todas", filter: () => true },
} as const
type View = keyof typeof VIEWS

export default async function ClaimsInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string; ok?: string }>
}) {
  await requireAdmin()
  const { ver, ok } = await searchParams
  const view: View = ver && ver in VIEWS ? (ver as View) : "pendientes"

  const all = await listClaims()
  // Pendientes: lo más urgente primero; el resto, lo más reciente primero
  const claims = all.filter(VIEWS[view].filter)
  if (view === "pendientes") claims.sort((a, b) => a.daysLeft - b.daysLeft)

  const pending = all.filter((c) => !c.done)
  const overdue = pending.filter((c) => c.daysLeft < 0).length
  const soon = pending.filter((c) => c.daysLeft >= 0 && c.daysLeft <= 5).length

  return (
    <div>
      {ok === "clave" ? (
        <div className="mb-6">
          <Notice tone="ok">Contraseña guardada. Ya puedes entrar con tu correo y esa contraseña.</Notice>
        </div>
      ) : null}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold">Libro de reclamaciones</h1>
          <p className="mt-1 text-[14px] text-[var(--color-azul-rgb)]/65">
            Plazo legal de respuesta: 15 días hábiles desde el registro.
          </p>
        </div>
        <a
          href={adminHref("/reclamaciones/exportar")}
          className="rounded-full border border-[rgba(0,48,53,0.2)] bg-white px-4 py-2 text-[13px] font-medium hover:bg-[rgba(0,48,53,0.04)]"
        >
          Exportar CSV
        </a>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Sin responder" value={pending.length} />
        <Stat label="Vencen en 5 días hábiles o menos" value={soon} tone={soon ? "warn" : undefined} />
        <Stat label="Vencidas" value={overdue} tone={overdue ? "danger" : undefined} />
      </div>

      <nav className="mt-8 flex gap-1 border-b border-[rgba(0,48,53,0.12)] text-[14px]">
        {(Object.keys(VIEWS) as View[]).map((key) => (
          <Link
            key={key}
            href={adminHref(`/reclamaciones?ver=${key}`)}
            className={
              key === view
                ? "-mb-px border-b-2 border-[var(--color-azul-rgb)] px-3 py-2 font-semibold"
                : "px-3 py-2 text-[var(--color-azul-rgb)]/60 hover:text-[var(--color-azul-rgb)]"
            }
          >
            {VIEWS[key].label}
          </Link>
        ))}
      </nav>

      {claims.length === 0 ? (
        <p className="mt-10 text-center text-[15px] text-[var(--color-azul-rgb)]/60">No hay hojas en esta vista.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-[16px] border border-[rgba(0,48,53,0.12)] bg-white">
          <table className="w-full min-w-[820px] text-left text-[14px]">
            <thead className="text-[12px] uppercase tracking-[0.08em] text-[var(--color-azul-rgb)]/55">
              <tr className="border-b border-[rgba(0,48,53,0.1)]">
                <th className="px-4 py-3 font-semibold">Hoja</th>
                <th className="px-4 py-3 font-semibold">Registro</th>
                <th className="px-4 py-3 font-semibold">Tipo</th>
                <th className="px-4 py-3 font-semibold">Asunto</th>
                <th className="px-4 py-3 font-semibold">Consumidor</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold">Plazo</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((claim) => (
                <tr key={claim.id} className="border-b border-[rgba(0,48,53,0.06)] last:border-0 hover:bg-[rgba(0,48,53,0.025)]">
                  <td className="whitespace-nowrap px-4 py-3 font-semibold">
                    <Link href={adminHref(`/reclamaciones/${claim.id}`)} className="hover:underline">
                      {claim.sheet}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--color-azul-rgb)]/75">{formatDateTime(claim.createdAt)}</td>
                  <td className="px-4 py-3">{claim.requestType}</td>
                  <td className="max-w-[260px] truncate px-4 py-3">
                    <Link href={adminHref(`/reclamaciones/${claim.id}`)} className="hover:underline">
                      {claim.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{claim.consumer.name}</td>
                  <td className="px-4 py-3"><StatusBadge status={claim.status} /></td>
                  <td className="px-4 py-3"><DeadlineBadge claim={claim} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "warn" | "danger" }) {
  const color = tone === "danger" ? "text-[#a13b2f]" : tone === "warn" ? "text-[#8a3d00]" : ""
  return (
    <div className="rounded-[16px] border border-[rgba(0,48,53,0.12)] bg-white px-5 py-4">
      <p className={`text-[28px] font-bold leading-none ${color}`}>{value}</p>
      <p className="mt-2 text-[13px] text-[var(--color-azul-rgb)]/65">{label}</p>
    </div>
  )
}
