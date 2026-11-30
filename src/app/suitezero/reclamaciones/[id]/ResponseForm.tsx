"use client"

import { useActionState } from "react"

import { sendResponseAction, type ResponseState } from "../../actions"

export function ResponseForm({
  claimId,
  recipient,
  testMode,
}: {
  claimId: string
  /** A quién saldrá realmente; null si fuera de producción no hay destino de prueba */
  recipient: string | null
  testMode: boolean
}) {
  const [state, action, pending] = useActionState<ResponseState, FormData>(sendResponseAction, {})

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="id" value={claimId} />
      <textarea
        name="body"
        rows={10}
        required
        minLength={20}
        defaultValue={state.body}
        placeholder="Escribe la respuesta al consumidor. Se envía tal cual, por correo, con el número de hoja."
        className="w-full rounded-[14px] border border-[rgba(0,48,53,0.22)] bg-white px-4 py-3 text-[15px] leading-relaxed outline-none focus:border-[rgba(0,48,53,0.5)]"
      />

      {testMode ? (
        <p className="rounded-[12px] bg-[#fff1cf] px-4 py-2 text-[13px] text-[#7a5300]">
          Modo de prueba: la respuesta {recipient ? <>irá a <strong>{recipient}</strong></> : "no se puede enviar"}, no al consumidor.
        </p>
      ) : null}

      <label className="flex cursor-pointer items-start gap-3 text-[14px]">
        <input type="checkbox" name="confirm" className="mt-1 h-4 w-4" />
        <span>
          Revisé la respuesta. Al enviarla sale por correo a{" "}
          <strong>{recipient ?? "—"}</strong>, la hoja pasa a «Respondido» y el texto ya no se puede cambiar.
        </span>
      </label>

      {state.error ? (
        <p role="alert" className="rounded-[12px] border border-[#a13b2f]/25 bg-[#a13b2f]/8 px-4 py-3 text-[14px] text-[#8d3327]">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending || !recipient}
        className="h-11 cursor-pointer rounded-full bg-[var(--color-azul-rgb)] px-6 text-[14px] font-semibold text-white hover:bg-[#00262a] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {pending ? "Enviando…" : "Enviar respuesta"}
      </button>
    </form>
  )
}
