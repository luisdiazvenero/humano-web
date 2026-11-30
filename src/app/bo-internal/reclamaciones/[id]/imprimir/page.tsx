import { notFound } from "next/navigation"

import { requireAdmin } from "@/lib/admin/auth"
import { PROVIDER_NAME, PROVIDER_RUC, STATUS_LABEL, formatCivil, getClaim } from "@/lib/admin/claims"
import { formatDateTime } from "../../../ui"
import { PrintButton } from "./PrintButton"

/**
 * Hoja completa con su respuesta, lista para imprimir o guardar en PDF
 * desde el navegador. Sirve como constancia para archivo o para Indecopi.
 */
export default async function ClaimPrintPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params
  const claim = await getClaim(id)
  if (!claim) notFound()

  const rows: Array<[string, string]> = [
    ["N.º de hoja", claim.sheet],
    ["Fecha de registro", formatDateTime(claim.createdAt)],
    ["Proveedor", `${PROVIDER_NAME} · RUC ${PROVIDER_RUC} · Malecón Balta 710, Miraflores, Lima`],
    ["Consumidor", claim.consumer.name],
    ["Documento", claim.consumer.document],
    ["Padre/madre o apoderado", claim.consumer.guardian || "No aplica"],
    ["Domicilio", claim.consumer.address],
    ["Teléfono", claim.consumer.phone],
    ["Correo", claim.consumer.email],
    ["Bien contratado", `${claim.item.type} — ${claim.item.description}`],
    ["Monto reclamado", claim.claimedAmount || "No consignado"],
    ["Tipo", claim.requestType],
    ["Asunto", claim.title],
    ["Estado", STATUS_LABEL[claim.status]],
    ["Fecha límite de respuesta", formatCivil(claim.due)],
  ]

  return (
    <article className="mx-auto max-w-[760px] bg-white p-8 text-[14px] print:p-0">
      <div className="mb-6 flex items-start justify-between print:mb-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.14em]">Libro de reclamaciones</p>
          <h1 className="mt-1 text-[22px] font-bold">Hoja de {claim.requestType.toLowerCase() || "reclamación"} {claim.sheet}</h1>
        </div>
        <PrintButton />
      </div>

      <table className="w-full border-collapse">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b border-[rgba(0,48,53,0.12)]">
              <td className="w-[38%] py-2 pr-4 align-top text-[var(--color-azul-rgb)]/65">{label}</td>
              <td className="py-2 align-top font-medium">{value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Block title="Descripción de los hechos" text={claim.description} />
      <Block title="Pedido del consumidor" text={claim.consumerRequest || "No consignado"} />
      <Block
        title="Respuesta del proveedor"
        text={claim.response?.body ?? "Sin respuesta registrada."}
        footer={
          claim.response
            ? `Enviada el ${formatDateTime(claim.response.sentAt)} a ${claim.response.sentTo} por ${claim.response.sentBy}` +
              (claim.response.messageId ? ` · Id. de envío ${claim.response.messageId}` : "")
            : undefined
        }
      />

      <p className="mt-8 text-[11px] text-[var(--color-azul-rgb)]/50">Generado el {formatDateTime(new Date().toISOString())}</p>
    </article>
  )
}

function Block({ title, text, footer }: { title: string; text: string; footer?: string }) {
  return (
    <section className="mt-6 break-inside-avoid">
      <h2 className="text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--color-azul-rgb)]/60">{title}</h2>
      <p className="mt-2 whitespace-pre-wrap leading-relaxed">{text}</p>
      {footer ? <p className="mt-2 text-[12px] text-[var(--color-azul-rgb)]/60">{footer}</p> : null}
    </section>
  )
}
