import { createHmac } from 'node:crypto'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getClientIp, rateLimitOrBlock } from '@/lib/rate-limit'
import { agenda, avisar, type CitaVista } from '@/lib/envios/citas'
import { bd } from '@/lib/envios/servidor'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const responder = (cuerpo: unknown, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } })
const sinEnlaces = (s: string) => !/https?:|www\.|<|>|[\p{L}\d]\.[\p{L}\d]{2,}/iu.test(s)
/** El nombre va en un correo que sale de Invent: solo letras, para que nadie lo use para mandarle mensajes a otra persona. */
const NOMBRE = /^[\p{L}\p{M}][\p{L}\p{M}.'’ -]*$/u
/** Quién reserva, sin guardar su dirección. */
const origen = (r: Request) => createHmac('sha256', process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').update(getClientIp(r)).digest('hex').slice(0, 32)

const pedido = z.object({
  inicio: z.string().datetime(), nombre: z.string().trim().min(2).max(60).regex(NOMBRE).refine(sinEnlaces), correo: z.string().trim().email().max(200),
  empresa: z.string().trim().max(120).refine(sinEnlaces).default(''), tema: z.string().trim().max(1000).default(''),
  zona: z.string().max(60).regex(/^[A-Za-z0-9_+\-/]*$/).default(''), idioma: z.enum(['es', 'en']).default('es'), enlace: z.string().max(40).default(''), sitio: z.string().max(200).default(''),
})

/** Horas libres. Es pública: solo dice qué horas hay, nunca con quién están ocupadas las demás. */
export async function GET(request: Request) {
  const freno = rateLimitOrBlock(request, { window: '1m', max: 40, key: 'agenda-ver' })
  if (freno) return freno
  try { const a = await agenda(); return responder({ libres: a.libres, minutos: a.ajustes.minutos }) } catch (e) {
    console.error('[agenda] ver', e instanceof Error ? e.message : 'error')
    return responder({ error: 'agenda' }, 502)
  }
}

export async function POST(request: Request) {
  const freno = rateLimitOrBlock(request, { window: '15m', max: 6, key: 'agenda-reservar' })
  if (freno) return freno
  const p = pedido.safeParse(await request.json().catch(() => null))
  if (!p.success) return responder({ error: 'datos', campo: p.error.issues[0]?.path[0] ?? null }, 422)
  if (p.data.sitio) return responder({ error: 'datos' }, 422) // casilla trampa: una persona no la ve
  try {
    const a = await agenda()
    const inicio = new Date(p.data.inicio).toISOString()
    if (!a.libres.includes(inicio)) return responder({ error: 'ocupada' }, 409)
    const { sitio: _, ...datos } = p.data
    const r = await bd<{ clave?: string; error?: string }>('agenda_reservar', { p_org: a.org, p_margen: a.ajustes.margen, p_c: { ...datos, origen: origen(request), inicio, fin: new Date(Date.parse(inicio) + a.ajustes.minutos * 6e4).toISOString(), sala: a.ajustes.sala } })
    if (!r.clave) return responder({ error: r.error ?? 'agenda' }, r.error === 'ocupada' ? 409 : 429)
    const cita = await bd<CitaVista>('agenda_ver', { p_clave: r.clave })
    const correo = await avisar(cita, new URL(`/agendar?cita=${r.clave}${p.data.idioma === 'en' ? '&l=en' : ''}`, request.url).toString())
    return responder({ clave: r.clave, inicio: cita.inicio, fin: cita.fin, sala: cita.sala, correo })
  } catch (e) {
    console.error('[agenda] reservar', e instanceof Error ? e.message : 'error')
    return responder({ error: 'agenda' }, 502)
  }
}
