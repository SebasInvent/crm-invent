'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { fechaCorta, fechaHora, plural, type Correo, type Hacer, type Vista } from './tipos'

const caja = 'rounded-lg border border-zinc-800 bg-zinc-950 p-4 md:p-6'
const boton = 'bg-white text-black hover:bg-zinc-200', suave = 'border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900'

function Tarea({ titulo, explica, children }: { titulo: string; explica: string; children: React.ReactNode }) {
  return <section className={caja}><h2 className="text-lg font-semibold text-white">{titulo}</h2><p className="mt-1 max-w-2xl text-sm text-zinc-400">{explica}</p><div className="mt-4">{children}</div></section>
}

export function Texto({ c }: { c: Correo }) {
  return <div className="rounded-md border border-zinc-800 bg-black p-4 text-sm">
    <p className="text-zinc-400">Para <span className="break-all text-zinc-200">{c.correo}</span>{c.copia && <>, con copia a <span className="break-all text-zinc-200">{c.copia}</span></>}</p>
    <p className="mt-1 font-medium text-white">{c.asunto}</p><p className="mt-3 max-w-[68ch] whitespace-pre-wrap leading-relaxed text-zinc-300">{c.texto}</p>
  </div>
}

function PorAprobar({ lista, hacer }: { lista: Correo[]; hacer: Hacer }) {
  const [abierto, setAbierto] = useState<string | null>(lista[0]?.id ?? null), [fuera, setFuera] = useState<string[]>([])
  const van = lista.filter((c) => !fuera.includes(c.id))
  return <Tarea titulo={`Aprobar ${plural(lista.length, 'correo', 'correos')}`} explica="Esto es lo que va a recibir cada empresa, letra por letra. Desmarca los que no quieras. Aprobar no envía: salen de a uno cuando enciendas el envío.">
    <ul className="divide-y divide-zinc-800 border-y border-zinc-800">{lista.map((c) => <li key={c.id}>
      <div className="flex items-center gap-3">
        <input type="checkbox" className="h-5 w-5 flex-shrink-0 accent-white" checked={!fuera.includes(c.id)} aria-label={`Incluir a ${c.empresa}`} onChange={(e) => setFuera(e.target.checked ? fuera.filter((x) => x !== c.id) : [...fuera, c.id])} />
        <button className="flex min-h-[3.25rem] min-w-0 flex-1 items-center justify-between gap-3 py-2 text-left" aria-expanded={abierto === c.id} onClick={() => setAbierto(abierto === c.id ? null : c.id)}>
          <span className="min-w-0"><span className="block truncate font-medium text-white">{c.empresa}</span><span className="block truncate text-sm text-zinc-400">{c.asunto}</span></span>
          <span className="flex-shrink-0 text-sm text-zinc-400">{abierto === c.id ? 'Cerrar' : 'Leer'}</span>
        </button>
      </div>
      {abierto === c.id && <div className="pb-4"><Texto c={c} /></div>}
    </li>)}</ul>
    <Button className={`mt-4 ${boton}`} disabled={!van.length} onClick={() => hacer({ que: 'aprobar', lista: van.map(({ id, huella }) => ({ id, huella })) }, `${plural(van.length, 'correo aprobado', 'correos aprobados')}`)}>Aprobar {plural(van.length, 'correo', 'correos')}</Button>
  </Tarea>
}

function Consulta({ lista, hacer }: { lista: Correo[]; hacer: Hacer }) {
  const [malos, setMalos] = useState<string[]>([]), [copiado, setCopiado] = useState(false)
  const libres = lista.filter((c) => !malos.includes(c.id)).map((c) => c.id)
  async function guardar() {
    if (malos.length && !(await hacer({ que: 'registro', ids: malos, resultado: 'excluido' }))) return
    if (libres.length) await hacer({ que: 'registro', ids: libres, resultado: 'libre' }, 'Consulta guardada')
  }
  return <Tarea titulo={`Consultar ${plural(lista.length, 'correo', 'correos')} en la CRC`} explica="En Colombia hay que mirar el registro de quienes no quieren publicidad antes de escribir. La consulta sirve hoy y mañana. La haces tú porque pide tu usuario.">
    <div className="flex flex-wrap gap-2">
      <Button className={suave} onClick={async () => { await navigator.clipboard.writeText(lista.map((c) => c.correo).join('\n')); setCopiado(true) }}>{copiado ? 'Copiados' : 'Copiar los correos'}</Button>
      <Button asChild className={suave}><a href="https://tramitescrcom.gov.co/tramitesCRC/publico/index.xhtml" target="_blank" rel="noreferrer">Abrir la CRC</a></Button>
    </div>
    <p className="mt-4 text-sm text-zinc-300">Marca solo los que aparezcan como excluidos:</p>
    <ul className="mt-2 grid gap-x-6 lg:grid-cols-2">{lista.map((c) => <li key={c.id}><label className="flex min-h-[2.75rem] items-center gap-3 text-sm">
      <input type="checkbox" className="h-5 w-5 flex-shrink-0 accent-red-500" checked={malos.includes(c.id)} onChange={(e) => setMalos(e.target.checked ? [...malos, c.id] : malos.filter((x) => x !== c.id))} /><span className="min-w-0 break-all text-zinc-200">{c.correo}</span></label></li>)}</ul>
    <Button className={`mt-4 ${boton}`} onClick={guardar}>{malos.length ? `Guardar: ${plural(libres.length, 'libre', 'libres')} y ${plural(malos.length, 'excluido', 'excluidos')}` : lista.length === 1 ? 'Guardar: está libre' : `Guardar: los ${lista.length} están libres`}</Button>
  </Tarea>
}

export function Pendientes({ v, hacer, irRespuestas }: { v: Vista; hacer: Hacer; irRespuestas: () => void }) {
  const cola = v.mensajes.filter((m) => m.estado === 'pendiente'), porAprobar = cola.filter((m) => !m.aprobado && !m.pausa), dudosos = v.mensajes.filter((m) => m.estado === 'revisar' || m.estado === 'fallo')
  // Solo los que saldrían hoy o mañana: consultar antes no sirve, la consulta vence.
  const manana = new Date(Date.parse(`${v.hoy}T00:00Z`) + 864e5).toISOString().slice(0, 10)
  const listos = cola.filter((m) => m.pais === 'Colombia' && m.aprobado && !m.pausa && !m.consultar).length
  const consultar = cola.filter((m) => m.consultar && m.aprobado && !m.pausa && (!m.noAntes || m.noAntes <= manana) && m.frenos.every((f) => /CRC|No sale antes/.test(f))).slice(0, Math.max(0, 2 * v.tope - v.hoySalieron - listos))
  const nuevas = v.respuestas.filter((r) => !r.atendida), nada = v.zoho.listo && !porAprobar.length && !consultar.length && !dudosos.length && !nuevas.length && !v.sinAviso.length
  return <div className="space-y-4">
    {dudosos.map((c) => <Tarea key={c.id} titulo={`¿Salió el correo de ${c.empresa}?`} explica={`${c.detalle ?? 'Zoho no confirmó.'} Mira en Enviados de Zoho si está el correo a ${c.correo}. ${c.estado === 'revisar' ? 'Mientras no contestes, no sale ninguno más.' : ''}`}>
      <div className="flex flex-wrap gap-2"><Button className={boton} onClick={() => hacer({ que: 'resolver', id: c.id, salio: true }, 'Marcado como enviado')}>Sí salió</Button><Button className={suave} onClick={() => hacer({ que: 'resolver', id: c.id, salio: false }, 'Vuelve a la fila')}>No salió, volver a la fila</Button></div></Tarea>)}
    {v.sinAviso.length > 0 && <Tarea titulo={`Avisar ${plural(v.sinAviso.length, 'reunión', 'reuniones')} a mano`} explica="La confirmación por correo no salió. Escríbele tú a cada persona.">
      <ul className="space-y-2 text-sm text-zinc-200">{v.sinAviso.map((c) => <li key={c.clave}>{c.nombre} (<span className="break-all">{c.correo}</span>): {c.cancelada ? 'canceló la del' : 'reservó para el'} {fechaHora(c.inicio)}</li>)}</ul></Tarea>}
    {nuevas.length > 0 && <Tarea titulo={`Contestar ${plural(nuevas.length, 'respuesta', 'respuestas')}`} explica={`Te escribieron: ${nuevas.slice(0, 3).map((r) => v.mensajes.find((m) => m.id === r.mensaje)?.empresa).join(', ')}.`}><Button className={boton} onClick={irRespuestas}>Leer y contestar</Button></Tarea>}
    {!v.zoho.listo && <Tarea titulo="Conectar tu correo de Zoho" explica="Das el permiso en la página de Zoho. Control puede leer y enviar correos, pero no borrar ni cambiar ajustes. Lo quitas cuando quieras desde Zoho.">
      {v.zoho.datos ? <Button asChild className={boton}><a href="/api/envios/zoho">Conectar Zoho</a></Button> : <p className="text-sm text-amber-300">Falta poner en Vercel los dos datos de la aplicación de Zoho.</p>}</Tarea>}
    {porAprobar.length > 0 && <PorAprobar key={porAprobar.map((c) => c.huella).join()} lista={porAprobar} hacer={hacer} />}
    {consultar.length > 0 && <Consulta key={consultar.map((c) => c.id).join()} lista={consultar} hacer={hacer} />}
    {nada && <section className={caja}><h2 className="text-lg font-semibold text-white">No tienes nada pendiente</h2><p className="mt-1 text-sm text-zinc-400">{cola.length ? `Quedan ${plural(cola.length, 'correo', 'correos')} en la fila. El próximo con fecha sale el ${fechaCorta(cola.map((c) => c.noAntes).filter(Boolean).sort()[0] ?? v.hoy)} o después.` : 'La fila está vacía. Los correos nuevos aparecen aquí para que los apruebes.'}</p></section>}
  </div>
}
