import { createHash, createPublicKey, verify } from 'node:crypto'

/**
 * Oficina comercial en 3D: el estado lo arma y lo firma el equipo de Invent.
 * Aquí solo vive la llave PÚBLICA. Este repositorio es público: ningún dato de clientes puede quedar en el código.
 */
export const LLAVE_PUBLICA = 'MCowBQYDK2VwAyEAisztnwQziHkcXVYjhDTX4r7pYfc7xK/lHVgaDu+9Byw='
export const BUCKET = 'oficina'
export const ARCHIVO = 'estado.json'
export const PESO_MAXIMO = 2_000_000
const VIGENCIA_MS = 5 * 60_000

/** Lo que se firma: para qué es, la hora y la huella del cuerpo exacto. Una firma de una cosa no sirve para otra. */
export const paraFirmar = (hora: string, cuerpo: string, para = 'oficina') => `${para}.${hora}.${createHash('sha256').update(cuerpo).digest('hex')}`

export function firmaValida(
  { hora, firma, cuerpo }: { hora: string | null; firma: string | null; cuerpo: string },
  ahora = Date.now(),
  llave = LLAVE_PUBLICA,
  para = 'oficina',
): boolean {
  if (!hora || !firma || !/^\d{13}$/.test(hora) || Math.abs(ahora - Number(hora)) > VIGENCIA_MS) return false
  try {
    const publica = createPublicKey({ key: Buffer.from(llave, 'base64'), format: 'der', type: 'spki' })
    return verify(null, Buffer.from(paraFirmar(hora, cuerpo, para)), publica, Buffer.from(firma, 'base64'))
  } catch {
    return false
  }
}

const LISTAS = ['leads', 'etapas', 'salas', 'equipo', 'categorias', 'paises', 'descartes', 'errores', 'firmes'] as const

/** Devuelve la fecha del estado si trae todo lo que la pantalla necesita; si no, null. */
export function fechaDelEstado(estado: unknown): number | null {
  if (!estado || typeof estado !== 'object') return null
  const e = estado as Record<string, unknown>
  if (!LISTAS.every((k) => Array.isArray(e[k])) || typeof e.porEtapa !== 'object' || typeof e.tareas !== 'object') return null
  const t = typeof e.leido === 'string' ? Date.parse(e.leido) : NaN
  return Number.isFinite(t) ? t : null
}
