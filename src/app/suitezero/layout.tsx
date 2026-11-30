import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { currentAdmin } from "@/lib/admin/auth"
import { adminEnabled, adminHref } from "@/lib/admin/config"
import { logoutAction } from "./actions"

export const metadata: Metadata = {
  title: "Panel · Hotel Humano",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
}

export const dynamic = "force-dynamic"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Sin ADMIN_SESSION_SECRET el panel está apagado
  if (!adminEnabled()) notFound()
  const user = await currentAdmin()

  return (
    <div className="min-h-screen bg-[#f6f4ec] text-[var(--color-azul-rgb)] print:bg-white">
      <header className="border-b border-[rgba(0,48,53,0.12)] bg-white print:hidden">
        <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between px-5">
          <div className="flex items-center gap-6">
            <span className="text-[13px] font-bold uppercase tracking-[0.16em]">Humano · Panel</span>
            {user ? (
              <nav className="text-[14px]">
                <Link href={adminHref("/reclamaciones")} className="font-medium hover:underline">
                  Libro de reclamaciones
                </Link>
              </nav>
            ) : null}
          </div>
          {user ? (
            <form action={logoutAction} className="flex items-center gap-4 text-[13px]">
              <span className="text-[var(--color-azul-rgb)]/60">{user.name}</span>
              <button type="submit" className="rounded-full border border-[rgba(0,48,53,0.2)] px-3 py-1 hover:bg-[rgba(0,48,53,0.05)]">
                Salir
              </button>
            </form>
          ) : null}
        </div>
      </header>
      <main className="mx-auto max-w-[1180px] px-5 py-8 print:max-w-none print:p-0">{children}</main>
    </div>
  )
}
