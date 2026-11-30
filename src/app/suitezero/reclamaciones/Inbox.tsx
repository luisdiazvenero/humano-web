import { AlarmClock, Download, Inbox, TriangleAlert } from "lucide-react"

import { requireAdmin } from "@/lib/admin/auth"
import { listClaims } from "@/lib/admin/claims"
import { ADMIN_BASE, adminHref } from "@/lib/admin/config"
import { Notice, PageHeader, StatCard } from "../ui"
import { CLAIM_VIEWS, type ClaimView } from "@/lib/admin/claims-shared"
import { ClaimsTable } from "./ClaimsTable"

/** Bandeja: cada vista tiene su ruta (/reclamaciones, /reclamaciones/pendientes…) */
export async function ClaimsInbox({ view, ok }: { view: ClaimView; ok?: string }) {
  await requireAdmin()

  const all = await listClaims()
  const pending = all.filter((c) => !c.done)
  const overdue = pending.filter((c) => c.daysLeft < 0).length
  const soon = pending.filter((c) => c.daysLeft >= 0 && c.daysLeft <= 5).length

  return (
    <div className="space-y-6">
      {ok === "clave" ? <Notice tone="ok">Contraseña guardada. Ya puedes entrar con tu correo y esa contraseña.</Notice> : null}

      <PageHeader
        eyebrow="Reclamaciones"
        title={CLAIM_VIEWS[view].label}
        description="Plazo legal de respuesta: 15 días hábiles desde el registro."
        action={
          <a
            href={adminHref("/reclamaciones/exportar")}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E6E2D7] bg-white px-4 py-2.5 text-[14px] font-medium shadow-[0_1px_2px_rgba(0,34,43,0.05)] hover:bg-[#FBFAF4]"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3 md:gap-6">
        <StatCard icon={<Inbox className="h-5 w-5" />} label="Sin responder" value={pending.length} />
        <StatCard
          icon={<AlarmClock className="h-5 w-5" />}
          label="Vencen en 5 días hábiles o menos"
          value={soon}
          tone={soon ? "warn" : undefined}
        />
        <StatCard
          icon={<TriangleAlert className="h-5 w-5" />}
          label="Vencidas"
          value={overdue}
          tone={overdue ? "danger" : undefined}
        />
      </div>

      <ClaimsTable claims={all} view={view} base={ADMIN_BASE} />
    </div>
  )
}
