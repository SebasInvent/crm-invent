import { NextResponse } from 'next/server'
import { z } from 'zod'
import { completar } from '@/lib/envios/agenda'
import { FALTA_REGISTRO, frenos, local, siguiente, tope } from '@/lib/envios/reglas'
import { abrirZoho, ajustar, apartarRespuesta, atender, bd, cambiarMensajes, exigirInvent, panel, soltarRespuesta } from '@/lib/envios/servidor'
import { credenciales, Dudoso } from '@/lib/envios/zoho'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60
const responder = (cuerpo: unknown, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'private, no-store' } })

async function vista(org: string) {
  const p = await panel(org), ahora = new Date(), hoy = local('America/Bogota', ahora).fecha, a = p.ajustes, d = siguiente(p.mensajes, ahora, p.bajas)
  return {
    hoy, encendido: a?.encendido ?? false, motivo: a?.motivo ?? null, zoho: { listo: Boolean(a?.zoho_refresh), correo: a?.zoho_correo ?? null, datos: Boolean(credenciales()) },
    ultimoTurno: a?.ultimo_turno ?? null, atrasado: Boolean(a?.zoho_refresh) && ahora.getTime() - Date.parse(a?.ultimo_turno ?? '2000-01-01') > 25 * 6e4, sinAviso: p.sin_aviso ?? [], error: a?.ultimo_error ?? null, agenda: completar(a?.agenda), tope: tope(p.mensajes, hoy), espera: d.mensaje ? null : d.motivo, sigue: d.mensaje?.id ?? null,
    hoySalieron: p.mensajes.filter((m) => m.enviado_en && local('America/Bogota', new Date(m.enviado_en)).fecha === hoy).length,
    mensajes: p.mensajes.map((m) => {
      const f = m.estado === 'pendiente' ? frenos(m, p.mensajes, hoy, p.bajas) : []
      return { id: m.id, empresa: m.empresa, correo: m.correo, copia: m.copia, pais: m.pais, asunto: m.asunto, texto: m.texto, huella: m.huella, estado: m.estado, aprobado: m.aprobado_huella === m.huella, pausa: m.pausa, noAntes: m.no_antes, enviado: m.enviado_en, detalle: m.detalle, frenos: f, consultar: f.includes(FALTA_REGISTRO), enlace: m.enlace }
    }),
    respuestas: p.respuestas.map((r) => ({ id: r.id, mensaje: r.mensaje_id, de: r.de, asunto: r.asunto, texto: r.texto, tipo: r.tipo, recibido: r.recibido_en, atendida: Boolean(r.atendida_en), contestado: r.contestado })),
  }
}

const id = z.string().regex(/^[a-z0-9-]{1,80}$/), hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), fecha = z.string().regex(/^\d{4}-\d\d-\d\d$/)
const accion = z.discriminatedUnion('que', [
  z.object({ que: z.literal('aprobar'), lista: z.array(z.object({ id, huella: z.string().max(64) })).min(1).max(500) }),
  z.object({ que: z.literal('pausar'), id, pausar: z.boolean() }),
  z.object({ que: z.literal('registro'), ids: z.array(id).min(1).max(500), resultado: z.enum(['libre', 'excluido']) }),
  z.object({ que: z.literal('encender'), encender: z.boolean() }),
  z.object({ que: z.literal('resolver'), id, salio: z.boolean() }),
  z.object({ que: z.literal('responder'), respuesta: z.string().uuid(), texto: z.string().trim().min(2).max(5000) }),
  z.object({ que: z.literal('atender'), respuesta: z.string().uuid() }),
  z.object({ que: z.literal('baja'), id }),
  z.object({ que: z.literal('agenda'), agenda: z.object({
    dias: z.record(z.enum(['1', '2', '3', '4', '5', '6']), z.array(z.tuple([hora, hora]).refine(([a, b]) => a < b)).max(4)), minutos: z.union([z.literal(20), z.literal(30), z.literal(45), z.literal(60)]), margen: z.number().int().min(0).max(120),
    avisoHoras: z.number().int().min(1).max(168), horizonteDias: z.number().int().min(3).max(60), desde: fecha.nullable(), bloqueados: z.array(fecha).max(100), sala: z.union([z.literal(''), z.string().url().startsWith('https://').max(300)]),
  }) }),
])

export async function GET() {
  try {
    const q = await exigirInvent()
    return 'falla' in q ? responder({ error: q.falla }, q.estado) : responder(await vista(q.org))
  } catch (e) {
    console.error('[envios] ver', e instanceof Error ? e.message : 'error')
    return responder({ error: 'No se pudieron leer los envíos. Intenta de nuevo en unos minutos.' }, 502)
  }
}

export async function POST(request: Request) {
  try {
    const q = await exigirInvent()
    if ('falla' in q) return responder({ error: q.falla }, q.estado)
    const p = accion.safeParse(await request.json().catch(() => null))
    if (!p.success) return responder({ error: 'Revisa los datos: hay algo que no está bien escrito.' }, 422)
    const a = p.data, org = q.org
    if (a.que === 'aprobar') {
      const n = await bd<number>('envios_aprobar', { p_org: org, p_usuario: q.usuario, p_lista: a.lista })
      if (n < a.lista.length) return responder({ ...(await vista(org)), aviso: `Aprobé ${n} de ${a.lista.length}: los demás cambiaron mientras los leías.` })
    } else if (a.que === 'pausar') await cambiarMensajes(org, [a.id], { pausa: a.pausar ? 'Lo pausaste tú' : null })
    else if (a.que === 'registro') await cambiarMensajes(org, a.ids, { registro: a.resultado, registro_fecha: local('America/Bogota', new Date()).fecha })
    else if (a.que === 'encender') {
      if (a.encender && !(await panel(org)).ajustes?.zoho_refresh) return responder({ error: 'Primero conecta Zoho.' }, 409)
      await ajustar(org, { encendido: a.encender, cambiado_por: q.usuario, cambiado_en: new Date().toISOString(), motivo: null })
    } else if (a.que === 'resolver') await bd('envios_cerrar', { p_org: org, p_id: a.id, p_estado: a.salio ? 'enviado' : 'pendiente', p_detalle: null, p_ahora: new Date().toISOString() })
    else if (a.que === 'atender') await atender(org, a.respuesta, null)
    else if (a.que === 'baja') await bd('envios_dar_baja', { p_org: org, p_mensaje: a.id })
    else if (a.que === 'agenda') await ajustar(org, { agenda: a.agenda })
    else {
      const d = await panel(org), r = d.respuestas.find((x) => x.id === a.respuesta)
      if (!r) return responder({ error: 'Esa respuesta ya no está.' }, 404)
      if (r.contestado) return responder({ error: 'Ya contestaste este correo.' }, 409)
      if (d.bajas.includes(r.de)) return responder({ error: 'Esa persona pidió no recibir más correos.' }, 409)
      const z = await abrirZoho(d.ajustes)
      if (!(await apartarRespuesta(org, r.id, a.texto))) return responder({ error: 'Ya contestaste este correo.' }, 409)
      try { await z.responder(d.ajustes!.zoho_correo!, r.de, r.zoho_id, /^re:/i.test(r.asunto ?? '') ? r.asunto! : `Re: ${r.asunto ?? ''}`, a.texto) } catch (e) {
        await soltarRespuesta(org, r.id)
        return responder({ error: e instanceof Dudoso ? 'Zoho no confirmó. Mira en Enviados antes de volver a intentar.' : 'Zoho no aceptó la respuesta.' }, 502)
      }
      await atender(org, r.id, a.texto)
    }
    return responder(await vista(org))
  } catch (e) {
    console.error('[envios] cambiar', e instanceof Error ? e.message : 'error')
    return responder({ error: 'No se pudo guardar el cambio. Intenta de nuevo.' }, 502)
  }
}
