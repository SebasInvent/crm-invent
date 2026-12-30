import { createHash } from 'node:crypto'

/**
 * Reglas de envío: qué correo puede salir, por qué no, y cuándo.
 * Fuente: reglas de contacto por país revisadas el 24-dic-2026. Este repositorio es público: aquí no va ningún dato de clientes.
 */
export interface Mensaje {
  id: string; empresa: string; correo: string; copia: string | null; pais: string; asunto: string; cuerpo: string; texto: string
  con_direccion: boolean; huella: string; orden: number | null; no_antes: string | null; a_mano: boolean; pausa: string | null
  estado: 'pendiente' | 'enviando' | 'enviado' | 'respondio' | 'rebote' | 'baja' | 'revisar' | 'fallo'
  aprobado_huella: string | null; aprobado_en: string | null; registro_fecha: string | null; registro: 'libre' | 'excluido' | null
  enlace: string; reclamado_en: string | null; enviado_en: string | null; detalle: string | null
}
interface Pais { zona: string; semana: [string, string]; sabado: [string, string] | null; registro?: boolean; direccion?: boolean; freno?: string; festivos: (anio: number) => string[] }

export const TOPE_POR_SEMANA = [10, 15, 20]
const PARECIDO_MAXIMO = 0.3
const DIAS_REGISTRO = 1
const [ESPERA_MIN, ESPERA_MAX] = [25, 60]

const iso = (d: Date) => d.toISOString().slice(0, 10)
const dia = (a: number, m: number, d: number) => new Date(Date.UTC(a, m - 1, d))
const mover = (d: Date, n: number) => new Date(d.getTime() + n * 864e5)
const alLunes = (d: Date) => mover(d, (8 - d.getUTCDay()) % 7)
const enesimo = (a: number, m: number, semana: number, n: number) => mover(dia(a, m, 1), ((semana - dia(a, m, 1).getUTCDay() + 7) % 7) + (n - 1) * 7)
function pascua(a: number): Date {
  const g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30
  const i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11))
  const l = i - ((a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7), m = 3 + Math.floor((l + 40) / 44)
  return dia(a, m, l + 28 - 31 * Math.floor(m / 4))
}
export function festivosColombia(a: number): string[] {
  const p = pascua(a)
  return [dia(a, 1, 1), dia(a, 5, 1), dia(a, 7, 20), dia(a, 8, 7), dia(a, 12, 8), dia(a, 12, 25), mover(p, -3), mover(p, -2), mover(p, 43), mover(p, 64), mover(p, 71),
    ...[[1, 6], [3, 19], [6, 29], [8, 15], [10, 12], [11, 1], [11, 11]].map(([m, d]) => alLunes(dia(a, m, d)))].map(iso)
}
function festivosEstadosUnidos(a: number): string[] {
  const memorial = mover(dia(a, 5, 31), -((dia(a, 5, 31).getUTCDay() + 6) % 7)), gracias = enesimo(a, 11, 4, 4)
  return [dia(a, 1, 1), enesimo(a, 1, 1, 3), enesimo(a, 2, 1, 3), memorial, dia(a, 6, 19), dia(a, 7, 4), enesimo(a, 9, 1, 1), enesimo(a, 10, 1, 2), dia(a, 11, 11), gracias, mover(gracias, 1), dia(a, 12, 25)].map(iso)
}
/** Días que no son festivo pero en los que nadie lee un correo comercial. */
const vispera = (f: string) => /-12-(24|31)$/.test(f)

export const PAISES: Record<string, Pais> = {
  Colombia: { zona: 'America/Bogota', semana: ['08:30', '17:30'], sabado: ['08:30', '14:00'], registro: true, festivos: festivosColombia },
  'Estados Unidos': { zona: 'America/New_York', semana: ['09:00', '16:30'], sabado: null, direccion: true, festivos: festivosEstadosUnidos },
  Perú: { zona: 'America/Lima', semana: ['09:00', '16:30'], sabado: null, freno: 'Perú está frenado: falta que un abogado confirme la Ley 32323', festivos: () => [] },
}

const PUBLICOS = /@(gmail|hotmail|outlook|yahoo|icloud|live|msn)\./i
export const dominioPropio = (c: string) => (PUBLICOS.test(c) ? null : c.toLowerCase().split('@')[1] ?? null)
const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean)

/** Huella de TODO lo que recibe la persona. Si cambia una letra, la aprobación deja de valer. */
export const huella = (m: { correo: string; copia?: string | null; asunto: string; texto: string }) =>
  createHash('sha256').update(JSON.stringify([m.correo.toLowerCase(), m.copia?.toLowerCase() || '', m.asunto, m.texto])).digest('hex').slice(0, 32)

export function parecido(a: string, b: string): number {
  const g = (t: string) => { const p = llano(t); return new Set(p.slice(0, -2).map((_, i) => p.slice(i, i + 3).join(' '))) }
  const x = g(a), y = g(b), [corto, largo] = x.size < y.size ? [x, y] : [y, x]
  return corto.size ? Array.from(corto).filter((s) => largo.has(s)).length / corto.size : 0
}

/** Fecha y minutos del día en una zona horaria. */
export function local(zona: string, t: Date): { fecha: string; minutos: number } {
  const [fecha, h] = new Intl.DateTimeFormat('sv-SE', { timeZone: zona, dateStyle: 'short', timeStyle: 'short' }).format(t).split(' ')
  return { fecha, minutos: Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) }
}
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00Z`) - Date.parse(`${a}T00:00Z`)) / 864e5)
const enMinutos = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3))

export function abierto(pais: string, ahora: Date): boolean {
  const p = PAISES[pais]
  if (!p) return false
  const { fecha, minutos } = local(p.zona, ahora), d = new Date(`${fecha}T00:00Z`).getUTCDay()
  if (d === 0 || vispera(fecha) || p.festivos(Number(fecha.slice(0, 4))).includes(fecha)) return false
  const v = d === 6 ? p.sabado : p.semana
  return Boolean(v) && minutos >= enMinutos(v![0]) && minutos <= enMinutos(v![1])
}

export const FALTA_APROBAR = 'Falta tu aprobación'
export const FALTA_REGISTRO = 'Falta consultar el registro de la CRC'
/** Todo lo que impide que un mensaje salga hoy. Lista vacía = puede salir. */
export function frenos(m: Mensaje, cola: Mensaje[], hoy: string, bajas: string[] = []): string[] {
  const p = PAISES[m.pais], f: string[] = []
  if (!p) return [`Todavía no hay reglas de contacto para ${m.pais}`]
  if (p.freno) f.push(p.freno)
  if (m.pausa) f.push(m.pausa)
  if (m.a_mano) f.push('Pide una revisión el mismo día: este lo envías tú')
  if (m.no_antes && hoy < m.no_antes) f.push(`No sale antes del ${m.no_antes}`)
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(m.correo) || (m.copia && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/i.test(m.copia))) f.push('El correo no es válido')
  if (bajas.includes(m.correo) || (m.copia && bajas.includes(m.copia))) f.push('Pidió no recibir más correos')
  if (!m.aprobado_huella) f.push(FALTA_APROBAR)
  else if (m.aprobado_huella !== m.huella) f.push('El texto cambió después de aprobarlo')
  if (p.direccion && !m.con_direccion) f.push('Falta la dirección postal de Invent al pie')
  if (p.registro) {
    if (m.registro === 'excluido') f.push('Está en el registro de excluidos de la CRC')
    else { const d = m.registro_fecha ? diasEntre(m.registro_fecha, hoy) : NaN; if (!(d >= 0 && d <= DIAS_REGISTRO)) f.push(FALTA_REGISTRO) }
  }
  if (/\[[A-ZÁÉÍÓÚÑ ]+\]|\{\{|undefined|\bnull\b/.test(`${m.asunto} ${m.texto}`)) f.push('Tiene un espacio sin llenar')
  const otros = cola.filter((o) => o.id !== m.id), d = dominioPropio(m.correo)
  if (otros.some((o) => o.correo === m.correo || (d && dominioPropio(o.correo) === d))) f.push('Esa empresa ya está en la lista')
  if (otros.some((o) => llano(o.asunto).join(' ') === llano(m.asunto).join(' '))) f.push('Asunto repetido')
  const s = otros.map((o) => ({ e: o.empresa, v: parecido(m.cuerpo, o.cuerpo) })).sort((a, b) => b.v - a.v)[0]
  if (s && s.v > PARECIDO_MAXIMO) f.push(`Se parece ${Math.round(s.v * 100)} % al de ${s.e}`)
  return f
}

/** Sube de a poco desde el primer envío real: 10 por día la primera semana, luego 15 y 20. */
export function tope(cola: Mensaje[], hoy: string): number {
  const primero = cola.map((m) => m.enviado_en && local('America/Bogota', new Date(m.enviado_en)).fecha).filter(Boolean).sort()[0]
  const semana = primero ? Math.max(0, Math.floor(diasEntre(primero, hoy) / 7)) : 0
  return TOPE_POR_SEMANA[Math.min(semana, TOPE_POR_SEMANA.length - 1)]
}
/** Espera distinta entre un correo y el siguiente, fija para cada par. */
export const espera = (id: string) => ESPERA_MIN + (createHash('sha256').update(id).digest().readUInt32BE(0) % (ESPERA_MAX - ESPERA_MIN + 1))

export interface Decision { mensaje: Mensaje | null; motivo?: string; tope?: number; minutos?: number }
/** El siguiente correo que toca ahora mismo, o por qué no toca ninguno. */
export function siguiente(cola: Mensaje[], ahora: Date, bajas: string[] = []): Decision {
  const hoy = local('America/Bogota', ahora).fecha, no = (motivo: string): Decision => ({ mensaje: null, motivo })
  if (cola.some((m) => m.estado === 'enviando' || m.estado === 'revisar')) return no('Hay un envío sin confirmar')
  if (cola.filter((m) => m.estado === 'fallo').length >= 2) return no('Fallaron dos envíos: revísalos antes de seguir')
  const salidos = cola.filter((m) => m.enviado_en).sort((a, b) => b.enviado_en!.localeCompare(a.enviado_en!)), max = tope(cola, hoy)
  if (salidos.filter((m) => local('America/Bogota', new Date(m.enviado_en!)).fecha === hoy).length >= max) return no('Ya salieron los de hoy')
  const minutos = salidos[0] ? espera(salidos[0].id) : 0
  if (salidos[0] && ahora.getTime() - Date.parse(salidos[0].enviado_en!) < minutos * 6e4) return no('Esperando para no enviar seguido')
  const listos = cola.filter((m) => m.estado === 'pendiente' && !frenos(m, cola, hoy, bajas).length)
  if (!listos.length) return no('No hay correos listos')
  const ya = listos.filter((m) => abierto(m.pais, ahora)).sort((a, b) => (a.orden ?? 999) - (b.orden ?? 999) || a.id.localeCompare(b.id))
  return ya[0] ? { mensaje: ya[0], tope: max, minutos } : no('Fuera del horario de envío')
}
