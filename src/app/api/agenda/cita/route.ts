import { NextResponse } from 'next/server'
import { rateLimitOrBlock } from '@/lib/rate-limit'
import { invitacion } from '@/lib/envios/agenda'
import { avisar, type CitaVista } from '@/lib/envios/citas'
import { bd } from '@/lib/envios/servidor'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const responder = (cuerpo: unknown, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })
const buscar = (clave: unknown) => (typeof clave === 'string' && /^[0-9a-f]{32}$/.test(clave) ? bd<CitaVista | null>('agenda_ver', { p_clave: clave }) : null)

/** Ver una reunión con su clave privada, o bajarla para el calendario con ?formato=ics. */
export async function GET(request: Request) {
  const freno = rateLimitOrBlock(request, { window: '1m', max: 30, key: 'agenda-cita' })
  if (freno) return freno
  try {
    const q = new URL(request.url).searchParams, c = await buscar(q.get('clave'))
    if (!c) return responder({ error: 'no-existe' }, 404)
    if (q.get('formato') === 'ics') return new NextResponse(invitacion(c, 'sebastian@inventagency.co', !c.activa), { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="reunion-invent.ics"', 'Cache-Control': 'no-store' } })
    return responder({ inicio: c.inicio, fin: c.fin, sala: c.sala, activa: c.activa, idioma: c.idioma })
  } catch { return responder({ error: 'agenda' }, 502) }
}

export async function DELETE(request: Request) {
  const freno = rateLimitOrBlock(request, { window: '15m', max: 10, key: 'agenda-cancelar' })
  if (freno) return freno
  try {
    const { clave } = (await request.json().catch(() => ({}))) as { clave?: unknown }, c = await buscar(clave)
    if (!c) return responder({ error: 'no-existe' }, 404)
    if (!(await bd<boolean>('agenda_cancelar', { p_clave: clave }))) return responder({ error: 'cancelada' }, 409)
    await avisar(c, new URL(`/agendar${c.idioma === 'en' ? '?l=en' : ''}`, request.url).toString(), true)
    return responder({ ok: true })
  } catch { return responder({ error: 'agenda' }, 502) }
}
