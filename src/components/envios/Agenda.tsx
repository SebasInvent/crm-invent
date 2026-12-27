'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AjustesAgenda } from '@/lib/envios/agenda'
import { fechaCorta, type Hacer } from './tipos'

const DIAS = [['1', 'Lunes'], ['2', 'Martes'], ['3', 'Miércoles'], ['4', 'Jueves'], ['5', 'Viernes'], ['6', 'Sábado']] as const
const campo = 'min-w-0 min-h-[2.75rem] rounded-md border border-zinc-700 bg-black px-3 text-base text-white [color-scheme:dark]'

export function Agenda({ inicial, hacer }: { inicial: AjustesAgenda; hacer: Hacer }) {
  const [a, setA] = useState(inicial), [bloquear, setBloquear] = useState(''), [copiado, setCopiado] = useState(false)
  const poner = (x: Partial<AjustesAgenda>) => setA({ ...a, ...x }), franja = (d: string, f: Array<[string, string]>) => poner({ dias: { ...a.dias, [d]: f } })
  const mala = Object.values(a.dias).flat().some(([x, y]) => !x || !y || x >= y)
  return <div className="space-y-4">
    <section className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 md:p-6">
      <h2 className="text-lg font-semibold text-white">Tu página para agendar</h2>
      <p className="mt-1 max-w-2xl text-sm text-zinc-400">El cliente escoge la hora y la reunión queda en el Calendario de Control. No ofrece horas en las que ya tengas algo en ese calendario; lo que tengas en Google o en el celular no lo ve.</p>
      <div className="mt-4 flex flex-wrap gap-2"><Button asChild className="bg-white text-black hover:bg-zinc-200"><a href="/agendar" target="_blank" rel="noreferrer">Ver la página</a></Button>
        <Button className="border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900" onClick={async () => { await navigator.clipboard.writeText(`${window.location.origin}/agendar`); setCopiado(true) }}>{copiado ? 'Enlace copiado' : 'Copiar el enlace'}</Button></div>
    </section>
    <section className="rounded-lg border border-zinc-800 bg-zinc-950 p-4 md:p-6">
      <h2 className="text-lg font-semibold text-white">Cuándo recibes reuniones</h2><p className="mt-1 text-sm text-zinc-400">En hora de Bogotá. Los festivos de Colombia ya están quitados.</p>
      <ul className="mt-4 divide-y divide-zinc-800">{DIAS.map(([d, nombre]) => { const f = a.dias[d] ?? []; return <li key={d} className="grid gap-2 py-3 md:grid-cols-[8rem_1fr] md:items-center">
        <span className="font-medium text-zinc-200">{nombre}</span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {f.map(([x, y], i) => <span key={i} className="flex w-full flex-wrap items-center gap-x-2 md:w-auto"><input type="time" step={900} aria-label={`${nombre}, desde`} className={campo} value={x} onChange={(e) => franja(d, f.map((z, j) => (j === i ? [e.target.value, z[1]] : z)))} /><span className="text-zinc-400">a</span>
            <input type="time" step={900} aria-label={`${nombre}, hasta`} className={campo} value={y} onChange={(e) => franja(d, f.map((z, j) => (j === i ? [z[0], e.target.value] : z)))} /><button className="min-h-[2.75rem] px-2 text-sm text-zinc-400 underline underline-offset-4" onClick={() => franja(d, f.filter((_, j) => j !== i))}>Quitar</button></span>)}
          {f.length < 3 && <button className="min-h-[2.75rem] px-1 text-sm text-zinc-200 underline underline-offset-4" onClick={() => franja(d, [...f, f.length ? ['14:00', '17:00'] : ['09:00', '12:00']])}>{f.length ? 'Agregar otra franja' : 'No recibo. Abrir este día'}</button>}
        </div></li> })}</ul>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <label className="grid gap-1.5 text-sm text-zinc-300">Cuánto dura<select className={campo} value={a.minutos} onChange={(e) => poner({ minutos: Number(e.target.value) })}>{[20, 30, 45, 60].map((n) => <option key={n} value={n}>{n} minutos</option>)}</select></label>
        <label className="grid gap-1.5 text-sm text-zinc-300">Con cuánta anticipación<select className={campo} value={a.avisoHoras} onChange={(e) => poner({ avisoHoras: Number(e.target.value) })}>{[4, 12, 24, 48].map((n) => <option key={n} value={n}>{n} horas</option>)}</select></label>
        <label className="grid gap-1.5 text-sm text-zinc-300">No dar reuniones antes del<input type="date" className={campo} value={a.desde ?? ''} onChange={(e) => poner({ desde: e.target.value || null })} /></label>
        <label className="grid gap-1.5 text-sm text-zinc-300">Enlace fijo de la videollamada<input type="url" className={campo} placeholder="https://meet.google.com/…" value={a.sala} onChange={(e) => poner({ sala: e.target.value.trim() })} /></label>
      </div>
      <div className="mt-6"><label className="grid gap-1.5 text-sm text-zinc-300" htmlFor="bloquear">Días que no recibes</label>
        <div className="mt-1.5 flex flex-wrap items-center gap-2"><input id="bloquear" type="date" className={campo} value={bloquear} onChange={(e) => setBloquear(e.target.value)} />
          <Button className="border border-zinc-700 bg-transparent text-zinc-200 hover:bg-zinc-900" disabled={!bloquear} onClick={() => { poner({ bloqueados: Array.from(new Set([...a.bloqueados, bloquear])).sort() }); setBloquear('') }}>Bloquear ese día</Button>
          {a.bloqueados.map((f) => <button key={f} className="min-h-[2.75rem] rounded-md border border-zinc-700 px-3 text-sm text-zinc-200" onClick={() => poner({ bloqueados: a.bloqueados.filter((x) => x !== f) })} aria-label={`Quitar el bloqueo del ${fechaCorta(f)}`}>{fechaCorta(f)}, quitar</button>)}</div></div>
      {mala && <p className="mt-4 text-sm text-red-300" role="alert">Hay una franja que termina antes de empezar.</p>}
      <Button className="mt-6 bg-white text-black hover:bg-zinc-200" disabled={mala} onClick={() => hacer({ que: 'agenda', agenda: a }, 'Horario guardado')}>Guardar el horario</Button>
    </section>
  </div>
}
