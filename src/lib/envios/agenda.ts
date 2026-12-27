/** Horas que se le ofrecen a un cliente. Todo se calcula en hora de Bogotá, que no cambia en el año (UTC-5). */
export interface AjustesAgenda {
  dias: Record<string, Array<[string, string]>> // 1 = lunes … 6 = sábado
  minutos: number; margen: number; avisoHoras: number; horizonteDias: number
  desde: string | null; bloqueados: string[]; sala: string
}
export const AGENDA_INICIAL: AjustesAgenda = {
  dias: Object.fromEntries(['1', '2', '3', '4', '5'].map((d) => [d, [['09:00', '12:00'], ['14:00', '17:00']]])) as AjustesAgenda['dias'],
  minutos: 30, margen: 15, avisoHoras: 24, horizonteDias: 21, desde: null, bloqueados: [], sala: '',
}
export const completar = (a: unknown): AjustesAgenda => ({ ...AGENDA_INICIAL, ...(a && typeof a === 'object' ? (a as Partial<AjustesAgenda>) : {}) })

const enBogota = (fecha: string, hora: string) => Date.parse(`${fecha}T${hora}:00-05:00`)
const fechaBogota = (t: number) => new Date(t - 5 * 36e5).toISOString().slice(0, 10)

export function huecos(a: AjustesAgenda, ocupado: Array<{ inicio: string; fin: string }>, festivos: (anio: number) => string[], ahora: Date): string[] {
  const libre: string[] = [], minimo = ahora.getTime() + a.avisoHoras * 36e5, dura = a.minutos * 6e4, margen = a.margen * 6e4
  const tomado = ocupado.map((o) => [Date.parse(o.inicio) - margen, Date.parse(o.fin) + margen])
  for (let i = 0; i <= a.horizonteDias; i++) {
    const fecha = fechaBogota(ahora.getTime() + i * 864e5), d = new Date(`${fecha}T00:00Z`).getUTCDay()
    if ((a.desde && fecha < a.desde) || a.bloqueados.includes(fecha) || /-12-(24|31)$/.test(fecha) || festivos(Number(fecha.slice(0, 4))).includes(fecha)) continue
    for (const [abre, cierra] of a.dias[String(d)] ?? []) {
      for (let t = enBogota(fecha, abre); t + dura <= enBogota(fecha, cierra); t += dura) {
        if (t >= minimo && !tomado.some(([x, y]) => t < y && t + dura > x)) libre.push(new Date(t).toISOString())
      }
    }
  }
  return libre
}

export interface Cita { id: string; inicio: string; fin: string; nombre: string; correo: string; empresa: string | null; tema: string | null; idioma: string; sala: string | null }
const sello = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, '')
const escapar = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
/** Las líneas de un .ics no pasan de 75 bytes; las largas se parten con un espacio delante. */
function doblar(l: string): string {
  const partes: string[] = []; let x = ''
  for (const c of Array.from(l)) { if (Buffer.byteLength(x + c) > 73) { partes.push(x); x = '' } x += c }
  return [...partes, x].join('\r\n ')
}
export function invitacion(c: Cita, organiza: string, cancelada = false, ahora = new Date()): string {
  const es = c.idioma !== 'en'
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Invent//Agenda//ES', 'CALSCALE:GREGORIAN', `METHOD:${cancelada ? 'CANCEL' : 'REQUEST'}`, 'BEGIN:VEVENT', `UID:${c.id}@inventagency.co`, `SEQUENCE:${cancelada ? 1 : 0}`,
    `DTSTAMP:${sello(ahora.toISOString())}`, `DTSTART:${sello(c.inicio)}`, `DTEND:${sello(c.fin)}`, `SUMMARY:${escapar(es ? `Invent y ${c.empresa || c.nombre}` : `Invent and ${c.empresa || c.nombre}`)}`,
    ...(c.sala ? [`LOCATION:${escapar(c.sala)}`] : []), `STATUS:${cancelada ? 'CANCELLED' : 'CONFIRMED'}`, `ORGANIZER;CN=Invent:mailto:${organiza}`, `ATTENDEE;RSVP=TRUE:mailto:${c.correo}`, 'END:VEVENT', 'END:VCALENDAR', ''].map(doblar).join('\r\n')
}

export function cuando(iso: string, zona: string, idioma: string): string {
  const f = (z: string) => new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CO', { timeZone: z, weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)).replace(/^(\p{L}+), (?=\d)/u, '$1 ')
  try { return f(zona) } catch { return f('America/Bogota') }
}
/** «hora estándar de Colombia» en vez de «America/Bogota». */
function nombreZona(zona: string, idioma: string): string {
  try { return new Intl.DateTimeFormat(idioma === 'en' ? 'en-US' : 'es-CO', { timeZone: zona, timeZoneName: 'long' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? zona } catch { return zona }
}
export function avisos(c: Cita & { zona: string | null }, enlace: string, cancelada = false) {
  const es = c.idioma !== 'en', zona = c.zona || 'America/Bogota', t = cuando(c.inicio, zona, c.idioma), lugar = nombreZona(zona, c.idioma)
  const cliente = cancelada
    ? { asunto: es ? 'Tu reunión con Invent quedó cancelada' : 'Your meeting with Invent was cancelled', texto: es ? `Hola, ${c.nombre}:\n\nCancelamos la reunión del ${t}. Si quieres otra hora, escógela aquí: ${enlace}\n\nSebastián Garzón\nInvent` : `Hi ${c.nombre},\n\nWe cancelled the meeting on ${t}. To pick another time: ${enlace}\n\nSebastián Garzón\nInvent` }
    : { asunto: es ? `Reunión con Invent: ${t}` : `Meeting with Invent: ${t}`, texto: es
      ? `Hola, ${c.nombre}:\n\nQuedamos para el ${t} (${lugar}).\n${c.sala ? `Nos vemos aquí: ${c.sala}` : 'Antes de la reunión te mando el enlace de la videollamada.'}\n\nSi no puedes, cancela o cambia la hora aquí: ${enlace}\n\nSebastián Garzón\nInvent`
      : `Hi ${c.nombre},\n\nWe are set for ${t} (${lugar}).\n${c.sala ? `Join here: ${c.sala}` : 'I will send you the video call link before the meeting.'}\n\nIf you cannot make it, cancel or change the time here: ${enlace}\n\nSebastián Garzón\nInvent` }
  const interno = { asunto: `${cancelada ? 'Cancelaron' : 'Reunión nueva'}: ${c.empresa || c.nombre}, ${cuando(c.inicio, 'America/Bogota', 'es')}`, texto: [`${c.nombre}${c.empresa ? `, de ${c.empresa}` : ''}`, c.correo, `${cuando(c.inicio, 'America/Bogota', 'es')} (Bogotá)`, c.tema ? `\nQué quiere hablar:\n${c.tema}` : '', c.sala || cancelada ? '' : '\nFalta mandarle el enlace de la videollamada.'].filter(Boolean).join('\n') }
  return { cliente, interno }
}
