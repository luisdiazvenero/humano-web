import Link from "next/link"
import { notFound } from "next/navigation"

import { requireAdmin } from "@/lib/admin/auth"
import {
  CLAIM_STATUSES,
  STATUS_LABEL,
  getClaim,
  getClaimEvents,
  responseRecipient,
  type ClaimEvent,
} from "@/lib/admin/claims"
import { adminHref } from "@/lib/admin/config"
import { addNoteAction, changeStatusAction } from "../../actions"
import { DeadlineBadge, Notice, StatusBadge, formatDateTime } from "../../ui"
import { ResponseForm } from "./ResponseForm"

const OK_MESSAGES: Record<string, string> = {
  estado: "Estado actualizado.",
  nota: "Nota añadida.",
  respuesta: "Respuesta enviada y registrada.",
}

export default async function ClaimDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  await requireAdmin()
  const { id } = await params
  const { ok, error } = await searchParams

  const claim = await getClaim(id)
  if (!claim) notFound()
  const events = await getClaimEvents(claim.id)
  const testMode = process.env.VERCEL_ENV !== "production"

  return (
    <div className="space-y-6">
      <div>
        <Link href={adminHref("/reclamaciones")} className="text-[13px] text-[var(--color-azul-rgb)]/60 hover:underline">
          ← Volver a la bandeja
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-[26px] font-bold text-[#00222B]">Hoja {claim.sheet}</h1>
          <StatusBadge status={claim.status} />
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-[rgba(0,48,53,0.15)]">
            {claim.requestType}
          </span>
        </div>
        <p className="mt-1 text-[14px] text-[var(--color-azul-rgb)]/65">
          Registrada el {formatDateTime(claim.createdAt)} · {claim.lang === "en" ? "en inglés" : "en español"}
        </p>
      </div>

      {ok && OK_MESSAGES[ok] ? <Notice tone="ok">{OK_MESSAGES[ok]}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!claim.noticeSent ? (
        <Notice tone="error">
          El aviso por correo de esta hoja no salió al registrarse: es posible que el consumidor no haya recibido su constancia.
        </Notice>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card title="Reclamo">
            <Field label="Asunto" value={claim.title} />
            <Field label="Descripción de los hechos" value={claim.description} long />
            <Field label="Pedido del consumidor" value={claim.consumerRequest || "No consignado"} long />
            <Field label="Monto reclamado" value={claim.claimedAmount || "No consignado"} />
            <Field label="Bien contratado" value={`${claim.item.type} — ${claim.item.description}`} />
          </Card>

          <Card title="Respuesta al consumidor">
            {claim.response ? (
              <div className="space-y-3">
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{claim.response.body}</p>
                <p className="border-t border-[rgba(0,48,53,0.1)] pt-3 text-[13px] text-[var(--color-azul-rgb)]/65">
                  Enviada el {formatDateTime(claim.response.sentAt)} por {claim.response.sentBy} a {claim.response.sentTo}
                  {claim.response.messageId ? ` · Mailjet ${claim.response.messageId}` : ""}
                </p>
              </div>
            ) : claim.status === "cerrado" ? (
              <p className="text-[14px] text-[var(--color-azul-rgb)]/65">
                Hoja cerrada sin respuesta desde el panel. Para responder, vuelve a ponerla «En revisión».
              </p>
            ) : (
              <ResponseForm claimId={claim.id} recipient={responseRecipient(claim)} testMode={testMode} />
            )}
          </Card>

          <Card title="Historial y notas internas">
            {events.length === 0 ? (
              <p className="text-[14px] text-[var(--color-azul-rgb)]/60">Todavía no hay actividad.</p>
            ) : (
              <ol className="space-y-3">
                {events.map((event) => (
                  <li key={event.id} className="border-l-2 border-[rgba(0,48,53,0.15)] pl-3">
                    <p className="text-[12px] text-[var(--color-azul-rgb)]/55">
                      {formatDateTime(event.created_at)} · {event.actor}
                    </p>
                    <p className="mt-0.5 whitespace-pre-wrap text-[14px]">{describeEvent(event)}</p>
                  </li>
                ))}
              </ol>
            )}
            <form action={addNoteAction} className="mt-5 space-y-2">
              <input type="hidden" name="id" value={claim.id} />
              <textarea
                name="body"
                rows={3}
                required
                placeholder="Nota interna (no la ve el consumidor)"
                className="w-full rounded-[12px] border border-[rgba(0,48,53,0.22)] bg-white px-3 py-2 text-[14px] outline-none focus:border-[rgba(0,48,53,0.5)]"
              />
              <button type="submit" className="cursor-pointer rounded-full border border-[rgba(0,48,53,0.25)] px-4 py-1.5 text-[13px] font-medium hover:bg-[rgba(0,48,53,0.05)]">
                Añadir nota
              </button>
            </form>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card title="Plazo legal">
            {claim.done ? (
              <p className="text-[14px]">Atendida.</p>
            ) : (
              <DeadlineBadge claim={claim} />
            )}
          </Card>

          <Card title="Estado">
            <form action={changeStatusAction} className="space-y-3">
              <input type="hidden" name="id" value={claim.id} />
              <select
                name="status"
                defaultValue={claim.status}
                className="h-10 w-full cursor-pointer rounded-[10px] border border-[rgba(0,48,53,0.22)] bg-white px-3 text-[14px]"
              >
                {CLAIM_STATUSES.map((s) => (
                  <option key={s} value={s} disabled={s === "respondido" && !claim.response}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <button type="submit" className="cursor-pointer w-full rounded-full border border-[rgba(0,48,53,0.25)] py-1.5 text-[13px] font-medium hover:bg-[rgba(0,48,53,0.05)]">
                Cambiar estado
              </button>
            </form>
          </Card>

          <Card title="Consumidor">
            <Field label="Nombre" value={claim.consumer.name} />
            <Field label="Documento" value={claim.consumer.document} />
            {claim.consumer.guardian ? <Field label="Padre/madre o apoderado" value={claim.consumer.guardian} /> : null}
            <Field label="Correo" value={claim.consumer.email} />
            <Field label="Teléfono" value={claim.consumer.phone} />
            <Field label="Domicilio" value={claim.consumer.address} />
          </Card>

          <a
            href={adminHref(`/reclamaciones/${claim.id}/imprimir`)}
            target="_blank"
            rel="noreferrer"
            className="block rounded-full border border-[rgba(0,48,53,0.2)] bg-white py-2 text-center text-[13px] font-medium hover:bg-[rgba(0,48,53,0.04)]"
          >
            Ver para imprimir / PDF
          </a>
        </aside>
      </div>
    </div>
  )
}

function describeEvent(event: ClaimEvent): string {
  if (event.kind === "nota") return `Nota: ${event.body ?? ""}`
  if (event.kind === "respuesta") return `Respuesta enviada a ${String(event.meta.to ?? "")}`
  const from = String(event.meta.from ?? "")
  const to = String(event.meta.to ?? "")
  const label = (s: string) => STATUS_LABEL[s as keyof typeof STATUS_LABEL] ?? s
  return `Estado: ${label(from)} → ${label(to)}`
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E6E2D7] bg-white p-5 md:p-6">
      <h2 className="mb-4 text-[12px] font-bold uppercase tracking-[0.12em] text-[var(--color-azul-rgb)]/55">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

function Field({ label, value, long }: { label: string; value: string; long?: boolean }) {
  return (
    <div>
      <p className="text-[12px] text-[var(--color-azul-rgb)]/55">{label}</p>
      <p className={`mt-0.5 text-[15px] ${long ? "whitespace-pre-wrap leading-relaxed" : "break-words"}`}>{value || "—"}</p>
    </div>
  )
}
