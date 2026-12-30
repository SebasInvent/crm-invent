import { requireAuth, requireOrg } from '@/lib/api-auth'
import { getServiceRoleClient } from '@/lib/supabase'
import { siguiente, type Mensaje } from './reglas'
import { deQuien, esRebote, limpiar, tipo } from './respuestas'
import { correrTurno, type Panel, type Resultado } from './turno'
import { credenciales, descifrar, Dudoso, renovar, zoho, type Zoho, sinEntidades } from './zoho'

/** Puente entre las reglas y lo de afuera: Supabase, Zoho y la sesión de Control. */
export async function bd<T>(funcion: string, datos: Record<string, unknown>): Promise<T> {
  const { data, error } = await (getServiceRoleClient() as any).rpc(funcion, datos)
  if (error) throw new Error(`${funcion}: ${error.message}`)
  return data as T
}
const tabla = (t: string) => getServiceRoleClient().from(t as any) as any

let org: string | null = null
export async function espacioInvent(): Promise<string> {
  if (org) return org
  const { data } = await tabla('organizations').select('id').eq('slug', 'invent').single()
  if (!data?.id) throw new Error('No existe el espacio de Invent')
  return (org = data.id as string)
}

/** Sesión comprobada con Supabase (la cookie sola no basta), espacio de Invent y rol de dueño o administrador. */
export async function exigirInvent(): Promise<{ org: string; usuario: string } | { falla: string; estado: number }> {
  const auth = await requireAuth()
  if (auth.error) return { falla: 'Inicia sesión para ver los envíos.', estado: 401 }
  const { data } = await getServiceRoleClient().auth.getUser(auth.session.access_token)
  if (!data.user || data.user.id !== auth.user.id) return { falla: 'Tu sesión venció. Vuelve a entrar.', estado: 401 }
  const o = await requireOrg()
  if (o.error || o.user.id !== data.user.id) return { falla: 'Tu cuenta no pertenece a ningún espacio.', estado: 403 }
  if (o.orgId !== (await espacioInvent())) return { falla: 'Los envíos solo están en el espacio de Invent.', estado: 403 }
  if (!['owner', 'admin'].includes(o.role)) return { falla: 'Solo quien administra el espacio puede manejar los envíos.', estado: 403 }
  return { org: o.orgId, usuario: data.user.id }
}

export const panel = (o: string) => bd<Panel>('envios_panel', { p_org: o })
export async function ajustar(o: string, cambios: Record<string, unknown>) {
  const { error } = await tabla('envios_ajustes').upsert({ org_id: o, ...cambios }, { onConflict: 'org_id' })
  if (error) throw new Error(error.message)
}
export async function agendaGuardada(o: string): Promise<unknown> {
  const { data, error } = await tabla('envios_ajustes').select('agenda').eq('org_id', o)
  if (error) throw new Error(error.message)
  return data?.[0]?.agenda
}
export async function marcarAvisada(cita: string) {
  const { error } = await tabla('citas').update({ avisada: true }).eq('id', cita)
  if (error) throw new Error(error.message)
}
export async function cambiarMensajes(o: string, ids: string[], cambios: Record<string, unknown>) {
  const { error } = await tabla('envios_mensajes').update({ ...cambios, updated_at: new Date().toISOString() }).eq('org_id', o).eq('estado', 'pendiente').in('id', ids)
  if (error) throw new Error(error.message)
}
export async function atender(o: string, id: string, contestado: string | null) {
  const { error } = await tabla('envios_respuestas').update({ atendida_en: new Date().toISOString(), ...(contestado ? { contestado } : {}) }).eq('org_id', o).eq('id', id)
  if (error) throw new Error(error.message)
}

/** Aparta la respuesta antes de enviarla: con dos pestañas abiertas solo una la contesta. */
export async function apartarRespuesta(o: string, id: string, texto: string): Promise<boolean> {
  const { data, error } = await tabla('envios_respuestas').update({ contestado: texto }).eq('org_id', o).eq('id', id).is('contestado', null).select('id')
  if (error) throw new Error(error.message)
  return data.length === 1
}
export async function soltarRespuesta(o: string, id: string) {
  const { error } = await tabla('envios_respuestas').update({ contestado: null }).eq('org_id', o).eq('id', id)
  if (error) throw new Error(error.message)
}

// Zoho deja pedir diez pases cada diez minutos: se guarda el que ya sirve.
let pase: { de: string; valor: string; vence: number } | null = null
export async function abrirZoho(a: Panel['ajustes']): Promise<Zoho> {
  const c = credenciales()
  if (!c || !a?.zoho_refresh || !a.zoho_cuenta) throw new Error('Falta conectar Zoho')
  if (!pase || pase.de !== a.zoho_refresh || pase.vence < Date.now()) pase = { de: a.zoho_refresh, valor: await renovar(c, descifrar(a.zoho_refresh, c.secreto)), vence: Date.now() + 50 * 6e4 }
  return zoho(pase.valor, a.zoho_cuenta)
}

export async function turno(): Promise<Resultado> {
  const o = await espacioInvent(), ahora = () => new Date()
  return correrTurno({
    ahora, panel: () => panel(o), siguiente, deQuien, esRebote, limpiar: (h) => limpiar(h, sinEntidades), tipo,
    anotar: (x) => ajustar(o, x),
    guardarRespuesta: (r) => bd('envios_guardar_respuesta', { p_org: o, p_r: r }),
    reclamar: (m: Mensaje, tope, minutos) => bd('envios_reclamar', { p_org: o, p_id: m.id, p_huella: m.huella, p_tope: tope, p_minutos: minutos, p_ahora: ahora().toISOString() }),
    cerrar: (id, estado, detalle) => bd('envios_cerrar', { p_org: o, p_id: id, p_estado: estado, p_detalle: detalle, p_ahora: ahora().toISOString() }),
    zoho: async () => abrirZoho((await panel(o)).ajustes),
    esDudoso: (e) => e instanceof Dudoso,
  })
}
