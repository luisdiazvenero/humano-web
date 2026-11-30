import { loginAction } from "../actions"

/*
 * El enlace del correo trae aquí. El acceso se abre al pulsar el botón y no
 * al cargar la página: los filtros de correo que visitan enlaces para
 * revisarlos no consumen el token.
 */
export default async function AdminEnterPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>
}) {
  const { t = "" } = await searchParams

  return (
    <div className="mx-auto mt-16 max-w-[420px] rounded-[20px] border border-[rgba(0,48,53,0.12)] bg-white p-8 text-center">
      <h1 className="text-[22px] font-bold">Entrar al panel</h1>
      <form action={loginAction} className="mt-6">
        <input type="hidden" name="t" value={t} />
        <button type="submit" className="h-11 w-full rounded-full bg-[var(--color-azul-rgb)] text-[14px] font-semibold text-white hover:bg-[#00262a]">
          Entrar
        </button>
      </form>
    </div>
  )
}
