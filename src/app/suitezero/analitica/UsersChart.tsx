"use client"

import { useMemo, useRef, useState } from "react"

/**
 * Usuarios por día: área de una sola serie con cruz y tooltip al pasar el
 * cursor. SVG propio, sin librerías. Una serie: el título la nombra y no
 * lleva leyenda.
 */

const W = 720
const H = 240
const PAD = { top: 16, right: 16, bottom: 28, left: 40 }
const STROKE = "#003744"

const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`))

function niceMax(value: number): number {
  if (value <= 4) return 4
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude * 4 >= value) ?? 10
  return step * magnitude * 4
}

export function UsersChart({ data }: { data: Array<{ date: string; users: number }> }) {
  const [hover, setHover] = useState<number | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const { points, max, ticks } = useMemo(() => {
    const max = niceMax(Math.max(0, ...data.map((d) => d.users)))
    const innerW = W - PAD.left - PAD.right
    const innerH = H - PAD.top - PAD.bottom
    const step = data.length > 1 ? innerW / (data.length - 1) : 0
    const points = data.map((d, i) => ({
      x: PAD.left + i * step,
      y: PAD.top + innerH - (d.users / max) * innerH,
      ...d,
    }))
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: Math.round(max * f), y: PAD.top + innerH - f * innerH }))
    return { points, max, ticks }
  }, [data])

  if (data.length === 0) {
    return <p className="py-16 text-center text-[14px] text-[#6B7785]">Sin datos en este período.</p>
  }

  const baseline = H - PAD.bottom
  const line = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")
  const area = `${line} L${points[points.length - 1].x.toFixed(1)},${baseline} L${points[0].x.toFixed(1)},${baseline} Z`
  // Etiquetas del eje X: unas 6, repartidas
  const every = Math.max(1, Math.ceil(points.length / 6))

  function onMove(event: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * W
    let nearest = 0
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].x - x) < Math.abs(points[nearest].x - x)) nearest = i
    }
    setHover(nearest)
  }

  const active = hover !== null ? points[hover] : null

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none"
        role="img"
        aria-label={`Usuarios por día, máximo de la escala ${max}`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="users-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={STROKE} stopOpacity="0.18" />
            <stop offset="100%" stopColor={STROKE} stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t.value}>
            <line x1={PAD.left} x2={W - PAD.right} y1={t.y} y2={t.y} stroke="#EFECE3" strokeWidth={1} />
            <text x={PAD.left - 8} y={t.y + 4} textAnchor="end" fontSize={11} fill="#6B7785">
              {t.value}
            </text>
          </g>
        ))}

        {points.map((p, i) =>
          i % every === 0 || i === points.length - 1 ? (
            <text key={p.date} x={p.x} y={H - 8} textAnchor="middle" fontSize={11} fill="#6B7785">
              {fmtDay(p.date)}
            </text>
          ) : null
        )}

        <path d={area} fill="url(#users-area)" />
        <path d={line} fill="none" stroke={STROKE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {active ? (
          <g>
            <line x1={active.x} x2={active.x} y1={PAD.top} y2={baseline} stroke="#3A4A55" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={active.x} cy={active.y} r={5} fill={STROKE} stroke="#fff" strokeWidth={2} />
          </g>
        ) : null}
      </svg>

      {active ? (
        <div
          className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-lg border border-[#E6E2D7] bg-white px-3 py-2 text-[12px] shadow-[0_8px_24px_rgba(0,34,43,0.12)]"
          style={{ left: `${(active.x / W) * 100}%` }}
        >
          <p className="text-[#6B7785]">{fmtDay(active.date)}</p>
          <p className="font-semibold text-[#00222B]">{active.users.toLocaleString("es-PE")} usuarios</p>
        </div>
      ) : null}
    </div>
  )
}
