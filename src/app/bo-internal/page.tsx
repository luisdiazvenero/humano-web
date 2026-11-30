import { redirect } from "next/navigation"

import { currentAdmin } from "@/lib/admin/auth"
import { adminHref } from "@/lib/admin/config"
import { requestLinkAction } from "./actions"

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ enviado?: string; caducado?: string }>
}) {
  if (await currentAdmin()) redirect(adminHref("/reclamaciones"))
  const params = await searchParams

  return (
    <div className="mx-auto mt-16 max-w-[420px] rounded-[20px] border border-[rgba(0,48,53,0.12)] bg-white p-8">
      <h1 className="text-[22px] font-bold">Entrar al panel</h1>

      {params.enviado ? (
        <p className="mt-4 text-[15px] leading-relaxed">
          Si el correo tiene acceso, te llegó un enlace para entrar. Caduca en 15 minutos.
          Revisa también la carpeta de spam.
        </p>
      ) : (
        <>
          {params.caducado ? (
            <p role="alert" className="mt-4 rounded-[12px] bg-[#a13b2f]/8 px-3 py-2 text-[14px] text-[#8d3327]">
              El enlace caducó o ya se usó. Pide uno nuevo.
            </p>
          ) : null}
          <p className="mt-3 text-[14px] leading-relaxed text-[var(--color-azul-rgb)]/70">
            Escribe tu correo y te enviaremos un enlace de acceso.
          </p>
          <form action={requestLinkAction} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 block text-[13px] font-semibold">Correo</span>
              <input
                type="email"
                name="email"
                required
                autoComplete="email"
                className="h-11 w-full rounded-[12px] border border-[rgba(0,48,53,0.22)] px-3 text-[15px] outline-none focus:border-[rgba(0,48,53,0.5)]"
              />
            </label>
            <button type="submit" className="h-11 w-full rounded-full bg-[var(--color-azul-rgb)] text-[14px] font-semibold text-white hover:bg-[#00262a]">
              Enviar enlace
            </button>
          </form>
        </>
      )}
    </div>
  )
}
