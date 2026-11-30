"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { BarChart3, BookOpenText, ChevronDown, LogOut, Menu, X } from "lucide-react"

import { logoutAction } from "./actions"

const BASE = "/suitezero"

export type ClaimCounts = { pendientes: number; respondidas: number; cerradas: number; todas: number; vencidas: number }

const CLAIM_VIEWS: Array<{ key: keyof Omit<ClaimCounts, "vencidas">; label: string }> = [
  { key: "todas", label: "Todas" },
  { key: "pendientes", label: "Pendientes" },
  { key: "respondidas", label: "Respondidas" },
  { key: "cerradas", label: "Cerradas" },
]

/**
 * Estructura del panel: sidebar a la izquierda (fija en escritorio, cajón en
 * móvil) y barra superior con el usuario. Inspirada en TailAdmin, con la
 * paleta de Humano.
 */
export function AdminShell({
  user,
  counts,
  children,
}: {
  user: { name: string; email: string }
  counts: ClaimCounts | null
  children: React.ReactNode
}) {
  const pathname = usePathname()
  // El cajón (móvil) queda abierto solo en la ruta donde se abrió: al navegar se cierra
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const open = openedAt === pathname
  const setOpen = (value: boolean) => setOpenedAt(value ? pathname : null)

  return (
    <div className="flex min-h-screen bg-[#F7F5EE] text-[#003744] print:block print:bg-white">
      {open ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 cursor-pointer bg-[#00222B]/40 lg:hidden"
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[290px] flex-col border-r border-[#E6E2D7] bg-white transition-transform duration-200 print:hidden lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[76px] items-center justify-between px-6">
          <Link href={`${BASE}/reclamaciones`} className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- SVG local */}
            <img src="/logo-humano.svg" alt="" width={28} height={32} className="h-8 w-auto" />
            <span className="leading-tight">
              <span className="block text-[15px] font-bold tracking-[0.04em]">HUMANO</span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.18em] text-[#6B7785]">Suite Zero</span>
            </span>
          </Link>
          <button
            type="button"
            aria-label="Cerrar menú"
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded-lg p-1.5 text-[#6B7785] hover:bg-[#F4EFDC] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 pb-6">
          <p className="mb-3 mt-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6B7785]">Menú</p>
          <ul className="space-y-1">
            <ClaimsMenu counts={counts} />
            <li>
              <NavItem
                href={`${BASE}/analitica`}
                icon={<BarChart3 className="h-5 w-5" />}
                label="Analítica"
                active={pathname.startsWith(`${BASE}/analitica`)}
              />
            </li>
          </ul>
        </nav>

        <div className="border-t border-[#E6E2D7] p-4">
          <UserMenu user={user} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Solo en móvil: botón para abrir el menú */}
        <header className="sticky top-0 z-20 flex h-[64px] items-center gap-3 border-b border-[#E6E2D7] bg-white px-4 print:hidden lg:hidden">
          <button
            type="button"
            aria-label="Abrir menú"
            onClick={() => setOpen(true)}
            className="cursor-pointer rounded-lg border border-[#E6E2D7] p-2 text-[#3A4A55] hover:bg-[#F4EFDC]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-[15px] font-bold tracking-[0.04em]">HUMANO</span>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8 print:max-w-none print:p-0">{children}</main>
      </div>
    </div>
  )
}

function ClaimsMenu({ counts }: { counts: ClaimCounts | null }) {
  const pathname = usePathname()
  const inClaims = pathname.startsWith(`${BASE}/reclamaciones`)
  const [expanded, setExpanded] = useState(true)
  const viewHref = (key: string) => (key === "todas" ? `${BASE}/reclamaciones` : `${BASE}/reclamaciones/${key}`)

  return (
    <li>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] font-medium transition-colors ${
          inClaims ? "bg-[#DBE7EA] text-[#003744]" : "text-[#3A4A55] hover:bg-[#F4EFDC]"
        }`}
      >
        <BookOpenText className="h-5 w-5 shrink-0" />
        <span className="flex-1">Reclamaciones</span>
        {counts && counts.vencidas > 0 ? (
          <span className="rounded-full bg-[#B91C1C] px-2 py-0.5 text-[11px] font-bold text-white" title="Vencidas">
            {counts.vencidas}
          </span>
        ) : null}
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
      {expanded ? (
        <ul className="mt-1 space-y-0.5 pl-11">
          {CLAIM_VIEWS.map((item) => {
            const active = pathname === viewHref(item.key)
            return (
              <li key={item.key}>
                <Link
                  href={viewHref(item.key)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-[14px] transition-colors ${
                    active ? "font-semibold text-[#003744]" : "text-[#6B7785] hover:text-[#003744]"
                  }`}
                >
                  {item.label}
                  {counts ? (
                    <span
                      className={`min-w-[24px] rounded-full px-2 py-0.5 text-center text-[11px] font-semibold ${
                        item.key === "pendientes" && counts.pendientes > 0
                          ? "bg-[#FFC85D] text-[#00222B]"
                          : active
                            ? "bg-[#DBE7EA] text-[#003744]"
                            : "bg-[#F4EFDC] text-[#6B7785]"
                      }`}
                    >
                      {counts[item.key]}
                    </span>
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>
      ) : null}
    </li>
  )
}

function NavItem({ href, icon, label, active }: { href: string; icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] font-medium transition-colors ${
        active ? "bg-[#DBE7EA] text-[#003744]" : "text-[#3A4A55] hover:bg-[#F4EFDC]"
      }`}
    >
      {icon}
      {label}
    </Link>
  )
}

function UserMenu({ user }: { user: { name: string; email: string } }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", close)
    return () => document.removeEventListener("mousedown", close)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left hover:bg-[#F4EFDC]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#003744] text-[13px] font-semibold text-white">
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium">{user.name}</span>
          <span className="block truncate text-[12px] text-[#6B7785]">{user.email}</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[#6B7785] transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
      {open ? (
        <div className="absolute inset-x-0 bottom-full mb-2 rounded-2xl border border-[#E6E2D7] bg-white p-2 shadow-[0_12px_32px_rgba(0,34,43,0.12)]">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-[14px] font-medium text-[#3A4A55] hover:bg-[#F4EFDC]"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </form>
        </div>
      ) : null}
    </div>
  )
}
