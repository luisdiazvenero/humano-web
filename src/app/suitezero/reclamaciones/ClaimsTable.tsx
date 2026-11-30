"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Search, X } from "lucide-react"

import { CLAIM_STATUSES, CLAIM_VIEWS, type Claim, type ClaimView } from "@/lib/admin/claims-shared"
import { DeadlineBadge, StatusBadge } from "../ui"

const DEADLINES = {
  todos: { label: "Cualquier plazo", filter: () => true },
  vencidas: { label: "Vencidas", filter: (c: Claim) => !c.done && c.daysLeft < 0 },
  "por-vencer": { label: "Vencen en 5 días o menos", filter: (c: Claim) => !c.done && c.daysLeft >= 0 && c.daysLeft <= 5 },
  "en-plazo": { label: "En plazo", filter: (c: Claim) => !c.done && c.daysLeft > 5 },
} as const
type Deadline = keyof typeof DEADLINES

type SortKey = "sheet" | "createdAt" | "type" | "title" | "consumer" | "status" | "deadline"

const COLUMNS: Array<{ key: SortKey; label: string; className: string }> = [
  { key: "sheet", label: "Hoja", className: "pl-6 pr-4" },
  { key: "createdAt", label: "Registro", className: "px-4" },
  { key: "type", label: "Tipo", className: "px-4" },
  { key: "title", label: "Asunto", className: "px-4" },
  { key: "consumer", label: "Consumidor", className: "px-4" },
  { key: "status", label: "Estado", className: "px-4" },
  { key: "deadline", label: "Plazo", className: "pl-4 pr-6" },
]

// Las atendidas no tienen plazo: van al final al ordenar por urgencia
const sortValue = (c: Claim, key: SortKey): string | number => {
  switch (key) {
    case "sheet": return c.sheet === "—" ? "~" : c.sheet
    case "createdAt": return c.createdAt
    case "type": return c.requestType
    case "title": return c.title.toLowerCase()
    case "consumer": return c.consumer.name.toLowerCase()
    case "status": return CLAIM_STATUSES.indexOf(c.status)
    case "deadline": return c.done ? Number.MAX_SAFE_INTEGER : c.daysLeft
  }
}

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")

/** Desplegable con flecha propia: la nativa queda pegada al borde */
function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 cursor-pointer appearance-none rounded-lg border border-[#E6E2D7] bg-white pl-3 pr-10 text-[14px] text-[#3A4A55] outline-none hover:border-[#C9C3B3] focus:border-[#003744]"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7785]" aria-hidden />
    </label>
  )
}

export function ClaimsTable({ claims, view, base }: { claims: Claim[]; view: ClaimView; base: string }) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [type, setType] = useState("todos")
  const [deadline, setDeadline] = useState<Deadline>("todos")
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "createdAt", dir: "desc" })

  const rows = useMemo(() => {
    const q = normalize(query.trim())
    const filtered = claims.filter(
      (c) =>
        CLAIM_VIEWS[view].filter(c) &&
        (type === "todos" || c.requestType === type) &&
        DEADLINES[deadline].filter(c) &&
        (!q ||
          normalize(
            [c.sheet, c.title, c.consumer.name, c.consumer.email, c.consumer.document, c.description].join(" ")
          ).includes(q))
    )
    const dir = sort.dir === "asc" ? 1 : -1
    return filtered.sort((a, b) => {
      const va = sortValue(a, sort.key)
      const vb = sortValue(b, sort.key)
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir
    })
  }, [claims, view, type, deadline, query, sort])

  const filtersActive = query !== "" || type !== "todos" || deadline !== "todos" || view !== "todas"

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "createdAt" ? "desc" : "asc" }))
  }

  // El estado va en la URL para que el menú lateral marque la misma vista
  const setView = (next: string) =>
    router.push(next === "todas" ? `${base}/reclamaciones` : `${base}/reclamaciones/${next}`, { scroll: false })

  return (
    <section className="overflow-hidden rounded-2xl border border-[#E6E2D7] bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-[#E6E2D7] px-5 py-4 sm:px-6">
        <label className="relative min-w-[220px] flex-1">
          <span className="sr-only">Buscar</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7785]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar hoja, asunto, nombre…"
            className="h-10 w-full rounded-lg border border-[#E6E2D7] bg-[#FBFAF4] pl-9 pr-3 text-[14px] outline-none placeholder:text-[#6B7785]/70 focus:border-[#003744] focus:bg-white"
          />
        </label>
        <Select label="Estado" value={view} onChange={setView}>
          {(Object.keys(CLAIM_VIEWS) as ClaimView[]).map((k) => (
            <option key={k} value={k}>
              {k === "todas" ? "Todos los estados" : CLAIM_VIEWS[k].label}
            </option>
          ))}
        </Select>
        <Select label="Tipo" value={type} onChange={setType}>
          <option value="todos">Reclamos y quejas</option>
          <option value="Reclamo">Reclamos</option>
          <option value="Queja">Quejas</option>
        </Select>
        <Select label="Plazo" value={deadline} onChange={(v) => setDeadline(v as Deadline)}>
          {(Object.keys(DEADLINES) as Deadline[]).map((k) => (
            <option key={k} value={k}>
              {DEADLINES[k].label}
            </option>
          ))}
        </Select>
        {filtersActive ? (
          <button
            type="button"
            onClick={() => {
              setQuery("")
              setType("todos")
              setDeadline("todos")
              if (view !== "todas") setView("todas")
            }}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium text-[#3A4A55] hover:bg-[#F4EFDC]"
          >
            <X className="h-4 w-4" />
            Limpiar
          </button>
        ) : null}
        <span className="ml-auto text-[13px] text-[#6B7785]">
          {rows.length} de {claims.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="px-6 py-14 text-center text-[15px] text-[#6B7785]">Ninguna hoja coincide con la búsqueda.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-[14px]">
            <thead className="bg-[#FBFAF4] text-[12px] text-[#6B7785]">
              <tr>
                {COLUMNS.map((col) => {
                  const active = sort.key === col.key
                  const Icon = active ? (sort.dir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown
                  return (
                    <th
                      key={col.key}
                      className={`${col.className} py-3 font-medium`}
                      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 hover:text-[#003744] ${active ? "text-[#003744]" : ""}`}
                      >
                        {col.label}
                        <Icon className={`h-3.5 w-3.5 ${active ? "" : "opacity-40"}`} aria-hidden />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((claim) => {
                const href = `${base}/reclamaciones/${claim.id}`
                return (
                  <tr key={claim.id} className="border-t border-[#EFECE3] hover:bg-[#FBFAF4]">
                    <td className="whitespace-nowrap py-4 pl-6 pr-4 font-semibold">
                      <Link href={href} className="hover:underline">{claim.sheet}</Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-[#3A4A55]">{formatDate(claim.createdAt)}</td>
                    <td className="px-4 py-4 text-[#3A4A55]">{claim.requestType}</td>
                    <td className="max-w-[240px] truncate px-4 py-4">
                      <Link href={href} className="font-medium hover:underline">{claim.title}</Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-[#3A4A55]">{claim.consumer.name}</td>
                    <td className="px-4 py-4"><StatusBadge status={claim.status} /></td>
                    <td className="py-4 pl-4 pr-6"><DeadlineBadge claim={claim} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: "America/Lima" }).format(new Date(iso))
