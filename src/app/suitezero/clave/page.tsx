import Link from "next/link"

import { MIN_PASSWORD_LENGTH } from "@/lib/admin/auth"
import { adminHref } from "@/lib/admin/config"
import { requestPasswordLinkAction, setPasswordAction } from "../actions"
import { AuthCard, Field, Notice, SubmitButton } from "../ui"

/*
 * Sin token: se pide un enlace al correo para crear o recuperar la contraseña.
 * Con token (el enlace del correo): se escribe la contraseña nueva. El enlace
 * se consume al guardar, no al abrirlo.
 */
export default async function PasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string; enviado?: string; caducado?: string; error?: string }>
}) {
  const { t, enviado, caducado, error } = await searchParams
  const back = (
    <p className="text-center text-[13px]">
      <Link href={adminHref("/")} className="text-[var(--color-azul-rgb)]/70 underline underline-offset-4 hover:text-[var(--color-azul-rgb)]">
        Volver a entrar
      </Link>
    </p>
  )

  if (t) {
    return (
      <AuthCard title="Nueva contraseña">
        {error ? <Notice tone="error">{error}</Notice> : null}
        <form action={setPasswordAction} className="space-y-4">
          <input type="hidden" name="t" value={t} />
          <Field
            label={`Contraseña (mínimo ${MIN_PASSWORD_LENGTH} caracteres)`}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
          />
          <Field label="Repite la contraseña" name="confirm" type="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} />
          <SubmitButton>Guardar y entrar</SubmitButton>
        </form>
      </AuthCard>
    )
  }

  if (enviado) {
    return (
      <AuthCard title="Revisa tu correo">
        <p className="text-[15px] leading-relaxed">
          Si el correo tiene acceso, te llegó un enlace para crear tu contraseña. Caduca en 15 minutos.
          Revisa también la carpeta de spam.
        </p>
        {back}
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Crear o recuperar contraseña">
      {caducado ? <Notice tone="error">El enlace caducó o ya se usó. Pide uno nuevo.</Notice> : null}
      <p className="text-[14px] leading-relaxed text-[var(--color-azul-rgb)]/70">
        Escribe tu correo y te enviaremos un enlace para crear una contraseña nueva.
      </p>
      <form action={requestPasswordLinkAction} className="space-y-4">
        <Field label="Correo" name="email" type="email" autoComplete="username" />
        <SubmitButton>Enviar enlace</SubmitButton>
      </form>
      {back}
    </AuthCard>
  )
}
