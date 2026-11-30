import { NextResponse } from "next/server"

import { currentAdmin } from "@/lib/admin/auth"
import { PROVIDER_NAME, PROVIDER_RUC, STATUS_LABEL, formatCivil, listClaims } from "@/lib/admin/claims"
import { limaDate, civilKey } from "@/lib/admin/business-days"

export const dynamic = "force-dynamic"

/** Todas las hojas con su trámite, en CSV (abre en Excel; separador ";") */
export async function GET() {
  if (!(await currentAdmin())) {
    return new NextResponse("No encontrado", { status: 404 })
  }

  const claims = await listClaims()
  const header = [
    "Hoja", "Fecha de registro", "Tipo", "Asunto", "Consumidor", "Documento", "Correo",
    "Teléfono", "Domicilio", "Bien contratado", "Descripción del bien", "Monto reclamado",
    "Hechos", "Pedido", "Estado", "Fecha límite", "Respuesta", "Respondida el", "Respondida por",
    "Proveedor",
  ]

  const rows = claims.map((c) => [
    c.sheet,
    new Date(c.createdAt).toLocaleString("es-PE", { timeZone: "America/Lima" }),
    c.requestType,
    c.title,
    c.consumer.name,
    c.consumer.document,
    c.consumer.email,
    c.consumer.phone,
    c.consumer.address,
    c.item.type,
    c.item.description,
    c.claimedAmount,
    c.description,
    c.consumerRequest,
    STATUS_LABEL[c.status],
    formatCivil(c.due),
    c.response?.body ?? "",
    c.response ? new Date(c.response.sentAt).toLocaleString("es-PE", { timeZone: "America/Lima" }) : "",
    c.response?.sentBy ?? "",
    `${PROVIDER_NAME} (RUC ${PROVIDER_RUC})`,
  ])

  // Celda segura: comillas escapadas y sin fórmulas (=, +, -, @) que Excel ejecutaría
  const cell = (value: string) => {
    const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
    return `"${safe.replace(/"/g, '""')}"`
  }
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n")

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="libro-reclamaciones-${civilKey(limaDate(new Date()))}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
