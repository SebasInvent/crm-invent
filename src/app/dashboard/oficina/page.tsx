/**
 * Oficina comercial en 3D. La maqueta es estática (public/oficina, se copia desde Invent/oficina con
 * `npm run copiar-al-crm`); los datos llegan de /api/oficina/estado, que exige sesión y el espacio de Invent.
 */
export default function OficinaPage() {
  return (
    <div className="-mx-4 -mb-4 h-[calc(100dvh-4rem)] md:-m-8 md:h-[100dvh]">
      <iframe src="/oficina/index.html" title="Oficina comercial de Invent" className="h-full w-full border-0 bg-[#f4f1ea]" />
    </div>
  )
}
