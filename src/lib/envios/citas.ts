import { Resend } from 'resend'
import { avisos, completar, huecos, invitacion, type AjustesAgenda, type Cita } from './agenda'
import { festivosColombia } from './reglas'
import { agendaGuardada, bd, espacioInvent, marcarAvisada } from './servidor'

export type CitaVista = Cita & { org_id: string; zona: string | null; activa: boolean }
const INTERNO = 'sebastian@inventagency.co'

export async function agenda(): Promise<{ org: string; ajustes: AjustesAgenda; libres: string[] }> {
  const org = await espacioInvent(), ajustes = completar(await agendaGuardada(org)), ahora = new Date()
  const ocupado = await bd<Array<{ inicio: string; fin: string }>>('agenda_ocupado', { p_org: org, p_desde: ahora.toISOString(), p_hasta: new Date(ahora.getTime() + (ajustes.horizonteDias + 1) * 864e5).toISOString() })
  return { org, ajustes, libres: huecos(ajustes, ocupado ?? [], festivosColombia, ahora) }
}

/**
 * Confirmación a quien acaba de reservar y aviso a Invent. Va por Resend porque la persona la pidió;
 * los correos en frío nunca pasan por aquí. Si falla, la reunión igual queda guardada y Control la muestra como pendiente de avisar.
 */
export async function avisar(c: CitaVista, enlace: string, cancelada = false): Promise<boolean> {
  const clave = process.env.RESEND_API_KEY?.trim()
  if (!clave) { console.error('[agenda] falta RESEND_API_KEY: la reunión quedó sin aviso'); return false }
  const r = new Resend(clave), de = `Invent <${process.env.FROM_EMAIL?.trim() || 'hola@inventagency.co'}>`, a = avisos(c, enlace, cancelada)
  const attachments = [{ filename: 'reunion-invent.ics', content: Buffer.from(invitacion(c, INTERNO, cancelada)) }]
  try {
    const salio = await Promise.all([
      r.emails.send({ from: de, to: c.correo, reply_to: INTERNO, subject: a.cliente.asunto, text: a.cliente.texto, attachments }),
      r.emails.send({ from: de, to: INTERNO, reply_to: c.correo, subject: a.interno.asunto, text: a.interno.texto, attachments }),
    ])
    if (salio.every((x) => !x.error)) await marcarAvisada(c.id)
    else console.error('[agenda] aviso', salio.map((x) => x.error?.name ?? 'bien').join(', '))
    return !salio[0].error
  } catch (e) { console.error('[agenda] aviso', e instanceof Error ? e.name : 'error'); return false }
}
