import Link from "next/link"
import { redirect } from "next/navigation"

import { currentAdmin } from "@/lib/admin/auth"
import { adminHref } from "@/lib/admin/config"
import { loginAction } from "./actions"
import { AuthCard, Field, Notice, SubmitButton } from "./ui"

export default async function ControlRoomLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; bloqueado?: string }>
}) {
  if (await currentAdmin()) redirect(adminHref("/reclamaciones"))
  const params = await searchParams

  return (
    <AuthCard title="Entrar">
      {params.error ? <Notice tone="error">Correo o contraseña incorrectos.</Notice> : null}
      {params.bloqueado ? (
        <Notice tone="error">Demasiados intentos fallidos. La cuenta queda bloqueada 15 minutos.</Notice>
      ) : null}
      <form action={loginAction} className="space-y-4">
        <Field label="Correo" name="email" type="email" autoComplete="username" />
        <Field label="Contraseña" name="password" type="password" autoComplete="current-password" />
        <SubmitButton>Entrar</SubmitButton>
      </form>
      <p className="text-center text-[13px]">
        <Link href={adminHref("/clave")} className="text-[var(--color-azul-rgb)]/70 underline underline-offset-4 hover:text-[var(--color-azul-rgb)]">
          Crear u olvidé mi contraseña
        </Link>
      </p>
    </AuthCard>
  )
}
