"use client"

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="cursor-pointer rounded-full border border-[rgba(0,48,53,0.25)] px-4 py-1.5 text-[13px] font-medium hover:bg-[rgba(0,48,53,0.05)] print:hidden"
    >
      Imprimir / Guardar PDF
    </button>
  )
}
