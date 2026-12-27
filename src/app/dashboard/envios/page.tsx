'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Agenda } from '@/components/envios/Agenda'
import { Pendientes, Texto } from '@/components/envios/Pendientes'
import { Respuestas } from '@/components/envios/Respuestas'
import { ESTADO, fechaHora, plural, type Correo, type Hacer, type Vista } from '@/components/envios/tipos'

const VISTAS = [['tuyo', 'Te toca a ti'], ['respuestas', 'Respuestas'], ['correos', 'Correos'], ['agenda', 'Agenda']] as const
const ZOHO: Record<string, string> = { listo: 'Zoho quedó conectado.', cancelado: 'No diste el permiso en Zoho.', vencido: 'El permiso se demoró mucho. Vuelve a conectar.', 'otra-cuenta': 'Entraste a otra cuenta de Zoho. Tiene que ser sebastian@inventagency.co.', 'sin-permiso': 'Falta tu permiso para conectar Zoho.', 'faltan-datos': 'Faltan los datos de Zoho en Vercel.', fallo: 'Zoho no respondió. Intenta otra vez.' }

function Fila({ c, hacer }: { c: Correo; hacer: Hacer }) {
  const [abierto, setAbierto] = useState(false)
  return <li>
    <button className="grid min-h-[3.5rem] w-full gap-x-4 gap-y-0.5 py-3 text-left md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_7rem]" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
      <span className="truncate font-medium text-white">{c.empresa}</span>
      <span className="text-sm text-zinc-400">{c.estado === 'pendiente' ? c.frenos[0] ?? 'Listo para salir' : c.enviado ? fechaHora(c.enviado) : c.detalle ?? ''}{c.estado === 'pendiente' && c.frenos.length > 1 ? ` y ${plural(c.frenos.length - 1, 'motivo más', 'motivos más')}` : ''}</span>
      <span className={`text-sm md:text-right ${c.estado === 'respondio' ? 'text-emerald-300' : ['rebote', 'revisar', 'fallo'].includes(c.estado) ? 'text-amber-300' : 'text-zinc-300'}`}>{ESTADO[c.estado]}</span>
    </button>
    {abierto && <div className="space-y-3 pb-5">
      {c.frenos.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-300">{c.frenos.map((f) => <li key={f}>{f}</li>)}</ul>}
      <Texto c={c} />
      {c.estado === 'pendiente' && <Button className="border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900" onClick={() => hacer({ que: 'pausar', id: c.id, pausar: !c.pausa }, c.pausa ? 'Vuelve a la fila' : 'En pausa')}>{c.pausa ? 'Quitar la pausa' : 'Pausar este correo'}</Button>}
    </div>}
  </li>
}

export default function EnviosPage() {
  const [v, setV] = useState<Vista | null>(null), [error, setError] = useState<string | null>(null), [vista, setVista] = useState<(typeof VISTAS)[number][0]>('tuyo'), [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(async () => {
    try { const r = await fetch('/api/envios'), j = await r.json(); if (r.ok) { setV(j); setError(null) } else setError(j.error) } catch { setError('No hay conexión con Control. Intenta de nuevo.') }
  }, [])
  useEffect(() => {
    cargar()
    const z = new URLSearchParams(window.location.search).get('zoho')
    if (z) { (z === 'listo' ? toast.success : toast.error)(ZOHO[z] ?? ZOHO.fallo); window.history.replaceState(null, '', '/dashboard/envios') }
  }, [cargar])
  const hacer: Hacer = async (accion, listo) => {
    try {
      const r = await fetch('/api/envios', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(accion) }), j = await r.json()
      if (!r.ok) { toast.error(j.error ?? 'No se pudo guardar'); return false }
      setV(j); if (j.aviso) toast.warning(j.aviso); else if (listo) toast.success(listo)
      return true
    } catch { toast.error('No hay conexión con Control. Intenta de nuevo.'); return false }
  }
  if (error && !v) return <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-6"><h1 className="text-xl font-semibold text-white">No se pudieron abrir los envíos</h1><p className="mt-1 text-zinc-400">{error}</p><Button className="mt-4 bg-white text-black hover:bg-zinc-200" onClick={cargar}>Intentar de nuevo</Button></div>
  if (!v) return <p className="p-8 text-zinc-400">Abriendo los envíos…</p>

  const cuenta = (e: Correo['estado']) => v.mensajes.filter((m) => m.estado === e).length, escritos = v.mensajes.filter((m) => !['pendiente', 'enviando', 'revisar', 'fallo'].includes(m.estado)).length, nuevas = v.respuestas.filter((r) => !r.atendida).length
  const situacion = !v.zoho.listo ? 'Falta conectar Zoho.' : !v.encendido ? v.motivo ?? 'No sale ningún correo hasta que lo enciendas.' : v.atrasado ? (v.ultimoTurno ? 'Con problemas: el reloj dejó de correr y no están saliendo correos ni leyéndose respuestas.' : 'Esperando la primera revisión del buzón, que tarda unos diez minutos.') : v.error ? `Con problemas: ${v.error}.` : `Hoy salieron ${v.hoySalieron} de ${v.tope}. ${v.espera ? `${v.espera}.` : 'El siguiente sale en unos minutos.'}`
  const orden: Record<string, number> = { respondio: 0, revisar: 1, fallo: 1, enviando: 1, pendiente: 2, enviado: 3, rebote: 4, baja: 5 }
  return <div className="mx-auto max-w-5xl space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0"><h1 className="text-3xl font-bold text-white">Envíos</h1><p className="mt-1 max-w-2xl text-zinc-300" role="status"><strong className={v.encendido ? 'text-emerald-300' : 'text-white'}>{v.encendido ? 'Encendido.' : 'Apagado.'}</strong> {situacion}</p>
        {v.ultimoTurno && <p className="mt-1 text-sm text-zinc-400">Última revisión del buzón: {fechaHora(v.ultimoTurno)}</p>}</div>
      <Button disabled={ocupado || (!v.zoho.listo && !v.encendido)} className={v.encendido ? 'border border-zinc-600 bg-transparent text-white hover:bg-zinc-900' : 'bg-white text-black hover:bg-zinc-200'} onClick={async () => {
        if (!v.encendido && !window.confirm(`Al encenderlo salen solos los correos que ya aprobaste, desde ${v.zoho.correo}, de a uno y máximo ${v.tope} por día. ¿Lo enciendes?`)) return
        setOcupado(true); await hacer({ que: 'encender', encender: !v.encendido }, v.encendido ? 'Envío apagado' : 'Envío encendido'); setOcupado(false)
      }}>{v.encendido ? 'Apagar el envío' : 'Encender el envío'}</Button>
    </header>
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-zinc-800 bg-zinc-800 md:grid-cols-4">{([['En la fila', cuenta('pendiente')], ['Escritos', escritos], ['Contestaron', cuenta('respondio')], ['Rebotaron', cuenta('rebote')]] as const).map(([n, x]) => <div key={n} className="bg-zinc-950 px-4 py-3"><dt className="text-sm text-zinc-400">{n}</dt><dd className="text-2xl font-semibold tabular-nums text-white">{x}</dd></div>)}</dl>
    <nav className="flex overflow-x-auto border-b sm:gap-1 border-zinc-800" aria-label="Secciones de envíos">{VISTAS.map(([id, nombre]) => <button key={id} aria-current={vista === id ? 'page' : undefined} onClick={() => setVista(id)} className={`min-h-[2.75rem] whitespace-nowrap border-b-2 px-2 text-sm sm:px-3 ${vista === id ? 'border-white font-semibold text-white' : 'border-transparent text-zinc-400 hover:text-white'}`}>{nombre}{id === 'respuestas' && nuevas > 0 ? ` (${nuevas})` : ''}</button>)}</nav>
    {vista === 'tuyo' && <Pendientes v={v} hacer={hacer} irRespuestas={() => setVista('respuestas')} />}
    {vista === 'respuestas' && <Respuestas v={v} hacer={hacer} />}
    {vista === 'correos' && (v.mensajes.length ? <ul className="divide-y divide-zinc-800 border-y border-zinc-800">{[...v.mensajes].sort((a, b) => orden[a.estado] - orden[b.estado]).map((c) => <Fila key={c.id} c={c} hacer={hacer} />)}</ul> : <p className="text-zinc-400">Todavía no ha llegado ninguna lista. Se sube desde el equipo de Invent.</p>)}
    {vista === 'agenda' && <Agenda inicial={v.agenda} hacer={hacer} />}
  </div>
}
