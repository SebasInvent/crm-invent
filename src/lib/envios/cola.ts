import { z } from 'zod'
import { huella } from './reglas'

/** Lo que manda el equipo de Invent. Se arma aquí el texto final, para que lo que apruebas sea letra por letra lo que sale. */
const mensaje = z.object({
  id: z.string().regex(/^[a-z0-9-]{1,80}$/), empresa: z.string().min(1).max(200), correo: z.string().email().max(200), copia: z.string().email().max(200).nullish(),
  pais: z.string().min(1).max(60), asunto: z.string().min(1).max(200), cuerpo: z.string().min(20).max(5000), cierre: z.string().max(1000).default(''),
  firma: z.string().max(400).nullish(), direccionPostal: z.string().max(300).nullish(), orden: z.number().int().nullish(), noAntes: z.string().regex(/^\d{4}-\d\d-\d\d$/).nullish(),
  fijado: z.object({ fecha: z.string(), hora: z.string() }).nullish(), estado: z.enum(['pendiente', 'programado', 'enviado', 'respondio', 'rebote', 'baja']),
  pausa: z.string().max(300).nullish(), registro: z.object({ fecha: z.string().regex(/^\d{4}-\d\d-\d\d$/), resultado: z.enum(['libre', 'excluido']) }).nullish(),
})
export const listaEnviada = z.object({ mensajes: z.array(mensaje).min(1).max(500) })
const FIRMA = 'Sebastián Garzón\nFundador y CEO, Invent\ninventagency.co'

export function preparar(m: z.infer<typeof mensaje>) {
  const texto = [m.cuerpo, m.firma || FIRMA, [m.cierre, m.direccionPostal].filter(Boolean).join('\n')].filter(Boolean).join('\n\n'), correo = m.correo.toLowerCase(), copia = m.copia?.toLowerCase() ?? null
  return {
    id: m.id, empresa: m.empresa, correo, copia, pais: m.pais, asunto: m.asunto, cuerpo: m.cuerpo, texto, con_direccion: Boolean(m.direccionPostal), huella: huella({ correo, copia, asunto: m.asunto, texto }),
    orden: m.orden ?? null, no_antes: m.noAntes ?? null, a_mano: Boolean(m.fijado) || m.estado === 'programado', pausa: m.pausa ?? null, estado: m.estado === 'programado' ? 'pendiente' : m.estado,
    registro_fecha: m.registro?.fecha ?? null, registro: m.registro?.resultado ?? null,
  }
}
