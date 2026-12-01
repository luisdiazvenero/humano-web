import { NextResponse, type NextRequest } from "next/server"

import { claimsNeedingAttention, formatCivil, listClaims } from "@/lib/admin/claims"
import { adminEnabled, adminHref, adminOrigin } from "@/lib/admin/config"
import { isBusinessDay, limaDate } from "@/lib/admin/business-days"
import { claimsNoticeCc, noticeBcc, recipientFor } from "@/lib/web/form-recipients"
import { escapeHtml } from "@/lib/web/form-utils"
import { sendMail } from "@/lib/web/mailer"

/**
 * Aviso diario de plazos del libro de reclamaciones: hojas sin responder que
 * vencen en 5 días hábiles o menos, o que ya vencieron. Va al buzón del
 * libro (form-recipients.ts) con copia a FORM_BCC. Si no hay nada urgente no
 * se manda correo.
 *
 * Lo dispara Vercel Cron (vercel.json). Si CRON_SECRET está definida, Vercel
 * la envía en la cabecera Authorization y se exige.
 */

export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  // Sin panel configurado no se avisa: el correo remite a él para responder
  if (!adminEnabled()) {
    return NextResponse.json({ ok: true, skipped: "admin_not_configured" })
  }

  // Fines de semana y feriados no se avisa: el plazo tampoco corre
  if (!isBusinessDay(limaDate(new Date()))) {
    return NextResponse.json({ ok: true, skipped: "non_business_day" })
  }

  let urgent
  try {
    urgent = claimsNeedingAttention(await listClaims())
  } catch (error) {
    console.error("[claims-deadlines]", error)
    return NextResponse.json({ ok: false, error: "db_error" }, { status: 502 })
  }

  if (urgent.length === 0) return NextResponse.json({ ok: true, urgent: 0 })

  const link = `${adminOrigin()}${adminHref("/reclamaciones")}`
  const lines = urgent.map((c) => {
    const when =
      c.daysLeft < 0 ? `VENCIDA hace ${-c.daysLeft} día(s) hábil(es)` : c.daysLeft === 0 ? "vence HOY" : `vence en ${c.daysLeft} día(s) hábil(es)`
    return `${c.sheet} · ${c.requestType} · ${c.title} — ${when} (${formatCivil(c.due)})`
  })
  const overdue = urgent.filter((c) => c.daysLeft < 0).length

  const text =
    `Hojas del libro de reclamaciones pendientes de respuesta:\n\n${lines.join("\n")}\n\n` +
    "El plazo legal es de 15 días hábiles improrrogables." +
    (link ? `\n\nResponder desde el panel: ${link}` : "")

  await sendMail({
    to: recipientFor("reclamaciones"),
    cc: claimsNoticeCc(),
    bcc: noticeBcc(),
    subject: `Libro de reclamaciones: ${urgent.length} hoja(s) por vencer${overdue ? `, ${overdue} vencida(s)` : ""}`,
    text,
    html:
      `<div style="font-family:Helvetica,Arial,sans-serif;color:#003035;line-height:1.5">` +
      `<p>Hojas del libro de reclamaciones pendientes de respuesta:</p><ul>` +
      lines.map((l) => `<li>${escapeHtml(l)}</li>`).join("") +
      `</ul><p style="color:#5b6f71">El plazo legal es de 15 días hábiles improrrogables.</p>` +
      (link ? `<p><a href="${escapeHtml(link)}">Responder desde el panel</a></p>` : "") +
      `</div>`,
  })

  return NextResponse.json({ ok: true, urgent: urgent.length })
}
