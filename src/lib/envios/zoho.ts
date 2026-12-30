import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'

/** Conexión con Zoho Mail: solo leer la cuenta, las carpetas y los mensajes, y enviar. Nada de borrar ni cambiar ajustes. */
const CUENTAS = 'https://accounts.zoho.com', CORREO = 'https://mail.zoho.com/api/accounts'
export const PERMISOS = ['ZohoMail.accounts.READ', 'ZohoMail.folders.READ', 'ZohoMail.messages.READ', 'ZohoMail.messages.CREATE']

export interface Credenciales { id: string; secreto: string }
export interface Entrante { zohoId: string; carpeta: string; de: string; asunto: string; recibido: Date }
type Pedir = typeof fetch

/** El envío pudo haber salido o no: nunca se reintenta solo. */
export class Dudoso extends Error {}

export const credenciales = (): Credenciales | null => {
  const id = process.env.ZOHO_CLIENT_ID?.trim(), secreto = process.env.ZOHO_CLIENT_SECRET?.trim()
  return id && secreto ? { id, secreto } : null
}

const llave = (secreto: string) => Buffer.from(hkdfSync('sha256', secreto, 'invent-control', 'zoho-refresh', 32))
export function cifrar(texto: string, secreto: string): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', llave(secreto), iv), d = Buffer.concat([c.update(texto, 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), d]).toString('base64')
}
export function descifrar(dato: string, secreto: string): string {
  const b = Buffer.from(dato, 'base64'), d = createDecipheriv('aes-256-gcm', llave(secreto), b.subarray(0, 12))
  d.setAuthTag(b.subarray(12, 28))
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')
}

export function direccionDePermiso(c: Credenciales, retorno: string, estado: string): string {
  const u = new URL(`${CUENTAS}/oauth/v2/auth`)
  u.search = new URLSearchParams({ client_id: c.id, response_type: 'code', redirect_uri: retorno, scope: PERMISOS.join(','), access_type: 'offline', prompt: 'consent', state: estado }).toString()
  return u.toString()
}

async function ficha(datos: Record<string, string>, pedir: Pedir) {
  const r = await pedir(`${CUENTAS}/oauth/v2/token`, { method: 'POST', body: new URLSearchParams(datos), signal: AbortSignal.timeout(15_000), redirect: 'error' })
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; error?: string }
  if (!r.ok || !j.access_token) throw new Error(`Zoho no dio acceso (${String(j.error ?? r.status).slice(0, 60)})`)
  return j as { access_token: string; refresh_token?: string }
}
export const canjear = (c: Credenciales, codigo: string, retorno: string, pedir: Pedir = fetch) =>
  ficha({ client_id: c.id, client_secret: c.secreto, grant_type: 'authorization_code', code: codigo, redirect_uri: retorno }, pedir)
export const renovar = async (c: Credenciales, refresh: string, pedir: Pedir = fetch) =>
  (await ficha({ client_id: c.id, client_secret: c.secreto, grant_type: 'refresh_token', refresh_token: refresh }, pedir)).access_token

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', iquest: '¿', iexcl: '¡', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»',
  ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', euro: '€', deg: '°', ordm: 'º', ordf: 'ª', copy: '©', reg: '®', trade: '™', zwnj: '', zwj: '', shy: '',
}
const TILDES: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327' }
export const sinEntidades = (s: string) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (t, e: string) => {
  if (e[0] !== '#') {
    const letra = /^([a-z])(acute|grave|circ|uml|tilde|cedil)$/i.exec(e)
    return letra ? (letra[1] + TILDES[letra[2].toLowerCase()]).normalize('NFC') : ENTIDADES[e.toLowerCase()] ?? t
  }
  const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : t
})
const direccion = (s: unknown) => (sinEntidades(String(s ?? '')).toLowerCase().match(/[^\s<>",;]+@[^\s<>",;]+/) ?? [''])[0]

export function zoho(token: string, cuenta: string, pedir: Pedir = fetch) {
  async function leer(ruta: string): Promise<any> {
    const r = await pedir(`${CORREO}${ruta}`, { headers: { Authorization: `Zoho-oauthtoken ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(15_000), redirect: 'error' })
    if (!r.ok) throw new Error(`Zoho respondió ${r.status} al leer`)
    return ((await r.json()) as { data: unknown }).data
  }
  const carpetas = async (): Promise<Array<{ folderId: string; folderName: string; folderType: string }>> => (await leer(`/${cuenta}/folders`)) ?? []
  const lista = async (carpeta: string, limite: number, inicio = 1): Promise<any[]> => (await leer(`/${cuenta}/messages/view?folderId=${carpeta}&start=${inicio}&limit=${limite}&sortBy=date&sortorder=false&includeto=true`)) ?? []

  /** Página por página hasta llegar a lo ya leído: tras una caída larga no se pierde ninguna respuesta. */
  async function desdeAhora(carpeta: string, desde: Date): Promise<any[]> {
    const todo: any[] = []
    for (let i = 0; i < 10; i++) {
      const hoja = await lista(carpeta, 100, i * 100 + 1); todo.push(...hoja)
      if (hoja.length < 100 || new Date(Number(hoja[hoja.length - 1].receivedTime ?? hoja[hoja.length - 1].receivedtime)) <= desde) break
    }
    return todo
  }

  async function mandar(ruta: string, cuerpo: Record<string, string>) {
    let r: Response
    try {
      r = await pedir(`${CORREO}/${cuenta}/messages${ruta}`, {
        method: 'POST', headers: { Authorization: `Zoho-oauthtoken ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ mailFormat: 'plaintext', encoding: 'UTF-8', ...cuerpo }), signal: AbortSignal.timeout(25_000), redirect: 'error',
      })
    } catch { throw new Dudoso('Zoho no contestó a tiempo') }
    if (r.status >= 500) throw new Dudoso(`Zoho respondió ${r.status}`)
    if (!r.ok) throw new Error(`Zoho rechazó el correo (${r.status})`)
  }

  return {
    /** La cuenta principal: su número y su dirección. */
    async cuentas(): Promise<Array<{ id: string; correo: string }>> {
      return ((await leer('')) as any[] ?? []).map((a) => ({ id: String(a.accountId), correo: String(a.primaryEmailAddress ?? a.mailboxAddress ?? '').toLowerCase() }))
    },
    /** ¿Ya hay algo para esta persona en Enviados o en Programados? Se mira justo antes de enviar. */
    async yaEscrito(correo: string): Promise<boolean> {
      const cs = (await carpetas()).filter((c) => /^(sent|outbox|scheduled)$/i.test(c.folderType) || /^(sent|outbox|scheduled)$/i.test(c.folderName))
      if (!cs.length) throw new Error('No encontré la carpeta de Enviados')
      for (const c of cs) if ((await lista(c.folderId, 200)).some((m) => sinEntidades(`${m.toAddress ?? ''} ${m.ccAddress ?? ''}`).toLowerCase().includes(correo.toLowerCase()))) return true
      return false
    },
    async entrantes(desde: Date): Promise<Entrante[]> {
      const cs = (await carpetas()).filter((c) => /^(inbox|spam)$/i.test(c.folderType)), todo: Entrante[] = []
      // Sin bandeja no se puede saber si alguien pidió no recibir más: mejor parar que enviar a ciegas.
      if (!cs.some((c) => /^inbox$/i.test(c.folderType))) throw new Error('No encontré la bandeja de entrada')
      for (const c of cs) for (const m of await desdeAhora(c.folderId, desde)) {
        const recibido = new Date(Number(m.receivedTime ?? m.receivedtime))
        if (recibido > desde) todo.push({ zohoId: String(m.messageId), carpeta: String(m.folderId ?? c.folderId), de: direccion(m.fromAddress ?? m.sender), asunto: sinEntidades(String(m.subject ?? '')), recibido })
      }
      return todo.sort((a, b) => a.recibido.getTime() - b.recibido.getTime())
    },
    contenido: async (carpeta: string, id: string): Promise<string> => String((await leer(`/${cuenta}/folders/${carpeta}/messages/${id}/content`))?.content ?? ''),
    enviar: (de: string, m: { correo: string; copia: string | null; asunto: string; texto: string }) =>
      mandar('', { fromAddress: de, toAddress: m.correo, ...(m.copia ? { ccAddress: m.copia } : {}), subject: m.asunto, content: m.texto }),
    responder: (de: string, a: string, zohoId: string, asunto: string, texto: string) =>
      mandar(`/${zohoId}`, { action: 'reply', fromAddress: de, toAddress: a, subject: asunto, content: texto }),
  }
}
export type Zoho = ReturnType<typeof zoho>
