import type { Entrante } from './zoho'
import type { Mensaje } from './reglas'

/** Entiende un correo que llega: de qué empresa es y qué quiere decir. Ante la duda es «respuesta» y la lees tú. */
export type Tipo = 'respuesta' | 'baja' | 'ausencia' | 'rebote'

const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const PUBLICOS = /@(gmail|hotmail|outlook|yahoo|icloud|live|msn)\./i
const sinRe = (s: string) => llano(s).replace(/^((re|rv|fw|fwd|aw)\s*:\s*)+/g, '').trim()

export const esRebote = (e: Pick<Entrante, 'de' | 'asunto'>) =>
  /^(mailer-daemon|postmaster|mail-daemon|bounce)/.test(e.de) || /undeliver|delivery status notification|failure notice|returned mail|no se (pudo|ha podido) entregar/.test(llano(e.asunto))

/** Solo mira a quienes ya se les escribió. El resto del buzón se ignora y no se guarda. */
export function deQuien(e: Pick<Entrante, 'de' | 'asunto' | 'recibido'>, cola: Mensaje[]): Mensaje | null {
  const c = cola.filter((m) => m.estado !== 'pendiente' && (!m.enviado_en || Date.parse(m.enviado_en) <= e.recibido.getTime() + 6e4))
  const dominio = PUBLICOS.test(e.de) ? null : e.de.split('@')[1], re = /^(re|rv|aw)\s*:/i.test(e.asunto.trim())
  return c.find((m) => m.correo === e.de || m.copia === e.de)
    ?? (dominio ? c.find((m) => !PUBLICOS.test(m.correo) && m.correo.split('@')[1] === dominio) : undefined)
    ?? (re ? c.find((m) => sinRe(m.asunto) === sinRe(e.asunto)) : undefined) ?? null
}

/** Deja solo lo que la persona escribió, sin el correo citado. `traducir` convierte «&aacute;» en «á»: sin eso un «no m&aacute;s» no se entendería. */
export function limpiar(html: string, traducir: (s: string) => string): string {
  const t = traducir(html.replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, '').replace(/<blockquote[\s\S]*$/i, '').replace(/<br\s*\/?>|<\/(p|div|li|tr|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/\u00a0/g, ' ')
  const corte = t.search(/^\s*(>|-{3,}\s*(original|mensaje|on )|_{8,}|(el|on) .{6,120}(escribi[oó]|wrote)\s*:?|(de|from|enviado|sent)\s*:\s.*@)/im)
  return (corte > 0 ? t.slice(0, corte) : t).replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 4000)
}

export function tipo(asunto: string, texto: string): Exclude<Tipo, 'rebote'> {
  const a = llano(asunto), t = llano(texto).replace(/[«»"“”.,;:!¡¿?*]/g, ' ').replace(/\s+/g, ' ').trim(), palabras = t.split(' ').length
  if (/fuera de (la )?oficina|out of (the )?office|automatic reply|auto-?reply|respuesta automatica|vacaciones/.test(a)) return 'ausencia'
  if (/^(no|no mas|no more|stop|baja|unsubscribe|remove|no gracias|no thanks|no thank you)( |$)/.test(t) && palabras <= 6) return 'baja'
  if (palabras <= 30 && /\b(no (me |nos )?(vuelv\w+ a |quier\w+ )?(escrib\w+|contact\w+|envi\w+|recibir)|unsubscribe|remove (me|us)|(dar|darme|denme) de baja|do not (contact|email)|don'?t (contact|email)|retir\w+ (mi|nuestro|de su) )/.test(t)) return 'baja'
  return 'respuesta'
}
