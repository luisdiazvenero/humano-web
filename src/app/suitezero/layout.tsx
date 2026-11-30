import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { currentAdmin } from "@/lib/admin/auth"
import { listClaims } from "@/lib/admin/claims"
import { adminEnabled } from "@/lib/admin/config"
import { AdminShell, type ClaimCounts } from "./AdminShell"

export const metadata: Metadata = {
  title: "Suite Zero · Hotel Humano",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
}

export const dynamic = "force-dynamic"

async function claimCounts(): Promise<ClaimCounts | null> {
  try {
    const claims = await listClaims()
    return {
      pendientes: claims.filter((c) => !c.done).length,
      respondidas: claims.filter((c) => c.status === "respondido").length,
      cerradas: claims.filter((c) => c.status === "cerrado").length,
      todas: claims.length,
      vencidas: claims.filter((c) => !c.done && c.daysLeft < 0).length,
    }
  } catch (error) {
    console.error("[suitezero] No se pudieron contar las hojas", error)
    return null
  }
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Sin ADMIN_SESSION_SECRET el panel está apagado
  if (!adminEnabled()) notFound()
  const user = await currentAdmin()

  // Sin sesión: solo las pantallas de acceso, sin menú
  if (!user) {
    return <div className="min-h-screen bg-[#F7F5EE] px-4 py-8 text-[#003744]">{children}</div>
  }

  return (
    <AdminShell user={user} counts={await claimCounts()}>
      {children}
    </AdminShell>
  )
}
