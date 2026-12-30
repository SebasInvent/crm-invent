'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { TEXTOS, type Idioma } from './textos'

interface Hecha { clave: string; inicio: string; sala: string | null; activa: boolean; correo?: boolean; para?: string }

export function Agendar({ idioma, enlace, cita }: { idioma: Idioma; enlace: string; cita: string }) {
  const t = TEXTOS[idioma]
  const [zona, setZona] = useState('America/Bogota')
  const [libres, setLibres] = useState<string[] | null>(null)
  const [minutos, setMinutos] = useState(30)
  const [semana, setSemana] = useState(0)
  const [hora, setHora] = useState<string | null>(null)
  const [hecha, setHecha] = useState<Hecha | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [confirma, setConfirma] = useState(false)
  const formulario = useRef<HTMLFormElement>(null), frase = useRef<HTMLHeadingElement>(null)
  const falla = (e?: string, estado?: number) => setError(t.errores[estado === 429 && e !== 'limite' && e !== 'llena' ? 'muchas' : e ?? 'agenda'] ?? t.errores.agenda)

  async function buscar() {
    try {
      const r = await fetch('/api/agenda'), j = await r.json()
      if (!r.ok) { falla(j.error, r.status); return }
      setLibres(j.libres); setMinutos(j.minutos)
    } catch { falla() }
  }
  useEffect(() => {
    setZona(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Bogota')
    if (!cita) { buscar(); return }
    fetch(`/api/agenda/cita?clave=${encodeURIComponent(cita)}`).then(async (r) => { const j = await r.json(); if (r.ok) setHecha({ clave: cita, ...j }); else falla(j.error, r.status) }).catch(() => falla())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const formato = useMemo(() => {
    const f = (o: Intl.DateTimeFormatOptions) => { const x = new Intl.DateTimeFormat(t.region, { timeZone: zona, ...o }); return (iso: string) => x.format(new Date(iso)) }
    const largo = f({ weekday: 'long', day: 'numeric', month: 'long' }), nombre = new Intl.DateTimeFormat(t.region, { timeZone: zona, timeZoneName: 'long' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? zona
    return { zona: nombre, dia: (iso: string) => (idioma === 'es' ? largo(iso).replace(',', '') : largo(iso)), hora: f({ hour: 'numeric', minute: '2-digit' }), semana: f({ weekday: 'long' }), corto: f({ day: 'numeric', month: 'short' }), clave: new Intl.DateTimeFormat('sv-SE', { timeZone: zona, dateStyle: 'short' }) }
  }, [zona, t.region, idioma])
  /** Las horas por día y los días por semana de lunes a domingo, en la zona de quien mira. */
  const semanas = useMemo(() => {
    const m = new Map<string, Map<string, string[]>>()
    for (const h of libres ?? []) {
      const d = formato.clave.format(new Date(h)), f = new Date(`${d}T00:00Z`), lunes = new Date(f.getTime() - ((f.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10)
      if (!m.has(lunes)) m.set(lunes, new Map())
      const s = m.get(lunes)!; s.set(d, [...(s.get(d) ?? []), h])
    }
    return Array.from(m.values()).map((s) => Array.from(s.values()))
  }, [libres, formato])
  const estaSemana = semanas[Math.min(semana, semanas.length - 1)] ?? []

  function escoger(h: string) { setHora(h); setError(null); setTimeout(() => formulario.current?.querySelector('input')?.focus(), 60) }
  async function reservar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    setOcupado(true); setError(null)
    try {
      const r = await fetch('/api/agenda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...d, inicio: hora, zona, idioma, enlace }) }), j = await r.json()
      if (r.ok) { setHecha({ clave: j.clave, inicio: j.inicio, sala: j.sala, activa: true, correo: j.correo, para: d.correo }); history.replaceState(null, '', `/agendar?cita=${j.clave}${idioma === 'en' ? '&l=en' : ''}`); setTimeout(() => frase.current?.focus(), 60) } else {
        falla(j.error, r.status)
        if (j.error === 'ocupada') { setHora(null); buscar() }
      }
    } catch { falla() } finally { setOcupado(false) }
  }
  async function cancelar() {
    setOcupado(true); setError(null)
    try {
      const r = await fetch('/api/agenda/cita', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clave: hecha!.clave }) }), j = await r.json()
      if (r.ok) { setHecha({ ...hecha!, activa: false }); setConfirma(false) } else falla(j.error, r.status)
    } catch { falla() } finally { setOcupado(false) }
  }

  const momento = hecha?.inicio ?? hora
  return (
    <main className={hecha ? 'hoja sola' : 'hoja'}>
      <header>
        <img src="/oficina/logo.svg" alt="Invent" className="logo" />
        <h1 ref={frase} tabIndex={-1} aria-live="polite">
          {hecha && !hecha.activa ? t.cancelada : <>{hecha && !hecha.para ? t.tuCita : t.antes}{' '}
            <span className={momento ? 'puesto' : 'hueco'}>{momento ? `${formato.dia(momento)} ${t.alas} ${formato.hora(momento)}` : t.vacio}</span>{momento && formato.hora(momento).endsWith('.') ? '' : '.'}</>}
        </h1>
        {!hecha && <><p className="quien">{t.quien} {libres && t.dura(minutos)}</p><p className="trae">{t.trae}</p></>}
        {hecha?.activa && <div className="cierre">
          {hecha.para && <p>{t.listo} {hecha.correo ? t.correoSi(hecha.para) : t.correoNo}</p>}
          <p>{hecha.sala ? <a href={hecha.sala} rel="noreferrer">{t.sala}</a> : t.sinSala}</p>
          <p className="zona">{t.zona(formato.zona)}</p>
          <div className="acciones">
            <a className="boton" href={`/api/agenda/cita?clave=${hecha.clave}&formato=ics`}>{t.ics}</a>
            {!confirma ? <button className="boton suave" onClick={() => setConfirma(true)}>{t.cancelar}</button> : <span className="seguro" role="group" aria-label={t.seguro}>{t.seguro}
              <button className="boton rojo" disabled={ocupado} onClick={cancelar}>{t.siCancelar}</button><button className="boton suave" onClick={() => setConfirma(false)}>{t.noCancelar}</button></span>}
          </div>
        </div>}
        {(hecha && !hecha.activa) || (cita && error && !hecha) ? <a className="boton" href={`/agendar${idioma === 'en' ? '?l=en' : ''}`}>{t.otra}</a> : null}
      </header>

      {!hecha && !cita && <section className="agenda" aria-busy={!libres && !error}>
        {!libres && !error && <p className="nota">{t.cargando}</p>}
        {libres && !libres.length && <p className="nota">{t.nada}</p>}
        {!hora && estaSemana.length > 0 && <>
          <nav><p className="zona">{t.zona(formato.zona)}</p>
            <button className="flecha" disabled={semana === 0} onClick={() => setSemana(semana - 1)} aria-label={t.antesSemana}>←</button>
            <button className="flecha" disabled={semana >= semanas.length - 1} onClick={() => setSemana(semana + 1)} aria-label={t.despues}>→</button></nav>
          <ol>{estaSemana.map((horas) => <li key={horas[0]}>
            <h2>{formato.semana(horas[0])} <small>{formato.corto(horas[0])}</small></h2>
            <div className="horas">{horas.map((h) => <button key={h} aria-label={`${formato.dia(h)} ${t.alas} ${formato.hora(h)}`} onClick={() => escoger(h)}>{formato.hora(h)}</button>)}</div>
          </li>)}</ol>
        </>}
        {hora && <form ref={formulario} onSubmit={reservar}>
          <button type="button" className="boton suave" onClick={() => setHora(null)}>{t.cambiar}</button>
          <label>{t.nombre}<input name="nombre" required minLength={2} maxLength={80} autoComplete="name" /></label>
          <label>{t.correo}<input name="correo" type="email" required maxLength={200} autoComplete="email" /></label>
          <label><span>{t.empresa} <i>({t.opcional})</i></span><input name="empresa" maxLength={120} autoComplete="organization" /></label>
          <label><span>{t.tema} <i>({t.opcional})</i></span><textarea name="tema" rows={3} maxLength={1000} /></label>
          <input name="sitio" className="trampa" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="boton" disabled={ocupado}>{ocupado ? t.reservando : t.reservar}</button>
        </form>}
      </section>}
      {error && <p className="error" role="alert">{error}</p>}
    </main>
  )
}
