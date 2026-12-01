/**
 * Destinatarios de los avisos que generan los formularios de la web.
 *
 * Estas direcciones viven aquí, en el repositorio, y no en variables de
 * entorno: un correo de destino no es un secreto, y tenerlo a la vista evita
 * el problema de no saber a quién está llegando realmente cada formulario.
 * Cambiarlo es un commit, así que git guarda qué cambió, cuándo y por quién.
 * Las credenciales (Mailjet, Supabase) sí siguen siendo variables secretas.
 *
 * Cada dirección admite un override por variable de entorno, pensado para
 * desarrollo: en local se apuntan a un correo propio desde .env.local para
 * probar sin molestar al hotel. En producción no deberían existir.
 */

export type FormKey = "eventos" | "contacto" | "reclamaciones"

const RECIPIENTS: Record<FormKey, { to: string; envVar: string }> = {
  // Cotizaciones de los espacios para eventos
  eventos: { to: "eventos@humanohoteles.com", envVar: "FORM_EVENTS_TO" },
  // Formulario de contacto general
  contacto: { to: "hola@humanohoteles.com", envVar: "FORM_CONTACT_TO" },
  // Libro de reclamaciones (Indecopi)
  reclamaciones: { to: "hola@humanohoteles.com", envVar: "FORM_CLAIMS_TO" },
}

/** A quién se avisa cuando alguien rellena el formulario. */
export function recipientFor(form: FormKey): string {
  const entry = RECIPIENTS[form]
  return process.env[entry.envVar]?.trim() || entry.to
}

/**
 * Motivos que se eligen en el formulario de contacto. Las consultas de
 * eventos van al equipo de eventos; el resto, al buzón general.
 */
export const CONTACT_TOPICS = ["general", "reservas", "eventos"] as const
export type ContactTopic = (typeof CONTACT_TOPICS)[number]

export function isContactTopic(value: string): value is ContactTopic {
  return (CONTACT_TOPICS as readonly string[]).includes(value)
}

/** A quién se avisa según el motivo elegido en el formulario de contacto. */
export function contactRecipientFor(topic: ContactTopic): string {
  return topic === "eventos" ? recipientFor("eventos") : recipientFor("contacto")
}

/**
 * Copia oculta de todos los avisos, para vigilar que el circuito funciona.
 * Va en variable de entorno (FORM_BCC) y no aquí porque suele ser un correo
 * personal y este repositorio es público. Vacía = no se manda copia.
 */
export function noticeBcc(): string | undefined {
  return process.env.FORM_BCC?.trim() || undefined
}

/**
 * Personas del hotel que también reciben los avisos del libro de
 * reclamaciones (registro nuevo y plazos por vencer), en copia. Va en
 * variable de entorno (FORM_CLAIMS_CC, separadas por comas) porque son
 * correos nominales y este repositorio es público. Vacía = nadie más.
 */
export function claimsNoticeCc(): string[] {
  return (process.env.FORM_CLAIMS_CC ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
}
