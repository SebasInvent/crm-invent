import { NextResponse } from 'next/server'
import { firmaValida, LLAVE_PUBLICA, PESO_MAXIMO } from '@/lib/oficina'
import { listaEnviada, preparar } from '@/lib/envios/cola'
import { bd, espacioInvent, panel } from '@/lib/envios/servidor'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const responder = (cuerpo: unknown, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'private, no-store' } })

/** Recibe firmada la lista de correos y devuelve en qué va cada uno. Traer un correo NO lo aprueba: eso se hace en Control. */
export async function POST(request: Request) {
  const cuerpo = await request.text()
  if (Buffer.byteLength(cuerpo) > PESO_MAXIMO) return responder({ error: 'Demasiado grande' }, 413)
  if (!firmaValida({ hora: request.headers.get('x-oficina-hora'), firma: request.headers.get('x-oficina-firma'), cuerpo }, Date.now(), LLAVE_PUBLICA, 'envios')) return responder({ error: 'Firma no válida' }, 401)
  let json: unknown = null
  try { json = JSON.parse(cuerpo) } catch { /* se responde abajo */ }
  const lista = listaEnviada.safeParse(json)
  if (!lista.success) return responder({ error: 'La lista está incompleta', donde: lista.error.issues.slice(0, 5).map((i) => i.path.join('.')) }, 422)
  try {
    const org = await espacioInvent()
    await bd('envios_importar', { p_org: org, p_mensajes: lista.data.mensajes.map(preparar) })
    const { mensajes, ajustes } = await panel(org)
    return responder({ ok: true, encendido: ajustes?.encendido ?? false, estados: mensajes.map((m) => ({ id: m.id, estado: m.estado, enviado: m.enviado_en, registro: m.registro_fecha && m.registro ? { fecha: m.registro_fecha, resultado: m.registro } : null })) })
  } catch (e) {
    console.error('[envios] cola', e instanceof Error ? e.message : 'error')
    return responder({ error: 'No se pudo guardar' }, 502)
  }
}
