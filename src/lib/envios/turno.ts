import type { Decision, Mensaje } from './reglas'
import type { Tipo } from './respuestas'
import type { Entrante, Zoho } from './zoho'

/**
 * Un turno: primero lee lo que llegó (alguien pudo pedir que no le escriban más) y después envía, como mucho, UN correo.
 * Todo entra por parámetros para poder probarlo entero sin Zoho y sin base de datos.
 */
export interface Panel {
  ajustes: { encendido: boolean; motivo: string | null; ultimo_turno: string | null; ultima_lectura: string | null; ultimo_error: string | null; zoho_correo: string | null; zoho_cuenta: string | null; zoho_refresh: string | null; zoho_estado: string | null; zoho_estado_en: string | null; agenda: Record<string, unknown> } | null
  mensajes: Mensaje[]; bajas: string[]
  sin_aviso?: Array<{ clave: string; nombre: string; correo: string; inicio: string; cancelada: boolean }>
  respuestas: Array<{ id: string; mensaje_id: string; zoho_id: string; de: string; asunto: string | null; texto: string | null; tipo: Tipo; recibido_en: string; atendida_en: string | null; contestado: string | null }>
}
export interface Piezas {
  ahora: () => Date
  panel: () => Promise<Panel>
  anotar: (x: { ultimo_turno?: string; ultima_lectura?: string; ultimo_error?: string | null }) => Promise<void>
  guardarRespuesta: (r: Record<string, unknown>) => Promise<boolean>
  reclamar: (m: Mensaje, tope: number, minutos: number) => Promise<string>
  cerrar: (id: string, estado: 'enviado' | 'pendiente' | 'revisar' | 'fallo', detalle: string | null) => Promise<void>
  zoho: () => Promise<Zoho>
  siguiente: (cola: Mensaje[], ahora: Date, bajas: string[]) => Decision
  esDudoso: (e: unknown) => boolean
  esRebote: (e: Entrante) => boolean
  deQuien: (e: Entrante, cola: Mensaje[]) => Mensaje | null
  limpiar: (html: string) => string
  tipo: (asunto: string, texto: string) => Tipo
}
export interface Resultado { leidas: number; enviado: string | null; motivo: string | null; nuevas: Array<{ empresa: string; tipo: Tipo }> }
const texto = (e: unknown) => (e instanceof Error ? e.message : 'Error').slice(0, 200)

async function leer(p: Piezas, z: Zoho, panel: Panel, inicio: Date) {
  const nuevas: Resultado['nuevas'] = [], vistas = new Set(panel.respuestas.map((r) => r.zoho_id))
  // Una hora de traslape: Zoho puede listar tarde un correo, y guardar dos veces el mismo no hace nada.
  const desde = new Date(panel.ajustes?.ultima_lectura ? Date.parse(panel.ajustes.ultima_lectura) - 36e5 : inicio.getTime() - 3 * 864e5)
  const cola = panel.mensajes.filter((m) => m.estado !== 'pendiente')
  if (cola.length) for (const e of await z.entrantes(desde)) {
    if (vistas.has(e.zohoId) || e.de === panel.ajustes?.zoho_correo) continue
    let m: Mensaje | null, contenido = '', t: Tipo
    if (p.esRebote(e)) {
      contenido = await z.contenido(e.carpeta, e.zohoId)
      m = cola.find((x) => contenido.toLowerCase().includes(x.correo)) ?? null; t = 'rebote'
    } else {
      m = p.deQuien(e, cola)
      if (!m) continue
      contenido = p.limpiar(await z.contenido(e.carpeta, e.zohoId)); t = p.tipo(e.asunto, contenido)
    }
    if (!m) continue
    const guardada = await p.guardarRespuesta({ mensaje_id: m.id, zoho_id: e.zohoId, de: e.de, asunto: e.asunto.slice(0, 300), texto: t === 'rebote' ? null : contenido, tipo: t, recibido_en: e.recibido.toISOString() })
    if (guardada) nuevas.push({ empresa: m.empresa, tipo: t })
  }
  return nuevas
}

export async function correrTurno(p: Piezas): Promise<Resultado> {
  const inicio = p.ahora(), r: Resultado = { leidas: 0, enviado: null, motivo: null, nuevas: [] }
  let panel = await p.panel()
  if (!panel.ajustes?.zoho_refresh) return { ...r, motivo: 'Falta conectar Zoho' }
  // Si el servidor se cayó a mitad de un envío no se sabe si salió: se deja para que lo mires tú.
  for (const m of panel.mensajes) if (m.estado === 'enviando' && inicio.getTime() - Date.parse(m.reclamado_en ?? '') > 10 * 6e4) await p.cerrar(m.id, 'revisar', 'El envío se cortó. Mira en Enviados si salió.')
  let z: Zoho
  try {
    z = await p.zoho()
    r.nuevas = await leer(p, z, panel, inicio); r.leidas = r.nuevas.length
    await p.anotar({ ultimo_turno: inicio.toISOString(), ultima_lectura: inicio.toISOString(), ultimo_error: null })
  } catch (e) {
    // Sin leer las respuestas no se envía: alguien pudo pedir que no le escriban.
    await p.anotar({ ultimo_turno: inicio.toISOString(), ultimo_error: texto(e) })
    return { ...r, motivo: texto(e) }
  }
  panel = await p.panel()
  if (!panel.ajustes?.encendido) return { ...r, motivo: 'El envío está apagado' }
  const d = p.siguiente(panel.mensajes, p.ahora(), panel.bajas)
  if (!d.mensaje) return { ...r, motivo: d.motivo }
  const m = d.mensaje, permiso = await p.reclamar(m, d.tope, d.minutos)
  if (permiso !== 'ok') return { ...r, motivo: permiso }
  try {
    if (await z.yaEscrito(m.correo)) { await p.cerrar(m.id, 'enviado', 'Ya estaba en Enviados de Zoho: no se repitió'); return { ...r, motivo: `${m.empresa} ya tenía un correo` } }
  } catch (e) { await p.cerrar(m.id, 'pendiente', null); await p.anotar({ ultimo_error: texto(e) }); return { ...r, motivo: texto(e) } }
  try { await z.enviar(panel.ajustes.zoho_correo!, m) } catch (e) {
    await p.cerrar(m.id, p.esDudoso(e) ? 'revisar' : 'fallo', texto(e)); await p.anotar({ ultimo_error: texto(e) })
    return { ...r, motivo: texto(e) }
  }
  await p.cerrar(m.id, 'enviado', null)
  return { ...r, enviado: m.empresa }
}
