import { NextResponse } from 'next/server'
import { bd, turno } from '@/lib/envios/servidor'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

/** Lo llama el reloj de la base cada diez minutos con un pase de un solo uso. No devuelve datos de nadie. */
export async function POST(request: Request) {
  const { pase } = (await request.json().catch(() => ({}))) as { pase?: unknown }
  if (typeof pase !== 'string' || !/^[0-9a-f-]{36}$/.test(pase)) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  try {
    if (!(await bd<boolean>('envios_usar_turno', { p_pase: pase }))) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    const r = await turno()
    return NextResponse.json({ ok: true, leidas: r.leidas, envio: Boolean(r.enviado) })
  } catch (e) {
    console.error('[envios] turno', e instanceof Error ? e.message : 'error')
    return NextResponse.json({ error: 'El turno falló' }, { status: 502 })
  }
}
