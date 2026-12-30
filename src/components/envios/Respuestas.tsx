'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { enIngles, fechaHora, type Correo, type Hacer, type Respuesta, type Vista } from './tipos'
import { Texto } from './Pendientes'

const TIPO: Record<Respuesta['tipo'], string> = { respuesta: 'Contestó', baja: 'Pidió no recibir más', ausencia: 'Respuesta automática', rebote: 'El correo rebotó' }

function borrador(c: Correo | undefined, minutos: number): string {
  const en = c ? enIngles(c.texto) : false, enlace = `${window.location.origin}/agendar${c ? `?e=${c.enlace}` : ''}${en ? `${c ? '&' : '?'}l=en` : ''}`
  return en ? `Hello,\n\nThank you for your reply. We can talk for ${minutos} minutes by video call. Pick the time that works for you here:\n${enlace}\n\nSebastián Garzón\nFounder and CEO, Invent`
    : `Buen día.\n\nGracias por contestar. Podemos hablar ${minutos} minutos por videollamada. Escoja aquí la hora que le sirva:\n${enlace}\n\nSebastián Garzón\nFundador y CEO, Invent`
}

function Una({ r, c, minutos, hacer }: { r: Respuesta; c: Correo | undefined; minutos: number; hacer: Hacer }) {
  const [texto, setTexto] = useState<string | null>(null), [antes, setAntes] = useState(false), [ocupado, setOcupado] = useState(false)
  return <li className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 md:p-6">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold text-white">{c?.empresa ?? r.de}</h2><p className="text-sm text-zinc-400">{TIPO[r.tipo]}, {fechaHora(r.recibido)}</p></div>
    <p className="break-all text-sm text-zinc-400">{r.de}</p>
    {r.texto && <p className="mt-4 max-w-[68ch] whitespace-pre-wrap leading-relaxed text-zinc-100">{r.texto}</p>}
    {c && <button className="mt-3 min-h-[2.75rem] text-sm text-zinc-300 underline underline-offset-4" aria-expanded={antes} onClick={() => setAntes(!antes)}>{antes ? 'Ocultar lo que le escribiste' : 'Ver lo que le escribiste'}</button>}
    {antes && c && <Texto c={c} />}
    {r.contestado && <div className="mt-4 border-l-2 border-zinc-600 pl-4 text-sm text-zinc-300"><p className="text-zinc-400">Le contestaste:</p><p className="whitespace-pre-wrap">{r.contestado}</p></div>}
    {!r.atendida && (texto === null ? <div className="mt-4 flex flex-wrap gap-2">
      <Button className="bg-white text-black hover:bg-zinc-200" onClick={() => setTexto(borrador(c, minutos))}>Contestar con mi agenda</Button>
      <Button className="border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900" onClick={() => hacer({ que: 'atender', respuesta: r.id }, 'Marcada como atendida')}>Ya la atendí</Button>
      {c && <Button className="border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900" onClick={() => window.confirm(`¿No escribirle más a ${c.empresa}?`) && hacer({ que: 'baja', id: c.id }, 'No se le vuelve a escribir')}>No escribirle más</Button>}
    </div> : <div className="mt-4">
      <label className="text-sm text-zinc-300" htmlFor={`r-${r.id}`}>Tu respuesta. Cámbiala como quieras antes de enviarla:</label>
      <textarea id={`r-${r.id}`} rows={10} maxLength={5000} className="mt-2 w-full max-w-2xl rounded-md border border-zinc-700 bg-black p-3 text-base leading-relaxed text-white" value={texto} onChange={(e) => setTexto(e.target.value)} />
      <div className="mt-3 flex flex-wrap gap-2"><Button className="bg-white text-black hover:bg-zinc-200" disabled={ocupado || texto.trim().length < 2} onClick={async () => { setOcupado(true); await hacer({ que: 'responder', respuesta: r.id, texto }, 'Respuesta enviada'); setOcupado(false) }}>{ocupado ? 'Enviando…' : `Enviar a ${r.de}`}</Button>
        <Button className="border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900" onClick={() => setTexto(null)}>Dejarla para después</Button></div>
    </div>)}
  </li>
}

export function Respuestas({ v, hacer }: { v: Vista; hacer: Hacer }) {
  if (!v.respuestas.length) return <section className="rounded-lg border border-zinc-800 bg-zinc-950 p-6"><h2 className="text-lg font-semibold text-white">Nadie ha contestado todavía</h2><p className="mt-1 max-w-2xl text-sm text-zinc-400">{v.zoho.listo ? 'Reviso tu buzón cada diez minutos. Aquí solo aparecen empresas a las que ya les escribiste.' : 'Cuando conectes Zoho, aquí aparecen las respuestas de las empresas a las que les escribiste.'}</p></section>
  return <ul className="space-y-4">{[...v.respuestas].sort((a, b) => Number(a.atendida) - Number(b.atendida)).map((r) => <Una key={r.id} r={r} c={v.mensajes.find((m) => m.id === r.mensaje)} minutos={v.agenda.minutos} hacer={hacer} />)}</ul>
}
