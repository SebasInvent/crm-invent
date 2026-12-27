import type { AjustesAgenda } from '@/lib/envios/agenda'

export interface Correo { id: string; empresa: string; correo: string; copia: string | null; pais: string; asunto: string; texto: string; huella: string; estado: 'pendiente' | 'enviando' | 'enviado' | 'respondio' | 'rebote' | 'baja' | 'revisar' | 'fallo'; aprobado: boolean; pausa: string | null; noAntes: string | null; enviado: string | null; detalle: string | null; frenos: string[]; consultar: boolean; enlace: string }
export interface Respuesta { id: string; mensaje: string; de: string; asunto: string | null; texto: string | null; tipo: 'respuesta' | 'baja' | 'ausencia' | 'rebote'; recibido: string; atendida: boolean; contestado: string | null }
export interface Vista { hoy: string; encendido: boolean; motivo: string | null; zoho: { listo: boolean; correo: string | null; datos: boolean }; ultimoTurno: string | null; atrasado: boolean; sinAviso: Array<{ clave: string; nombre: string; correo: string; inicio: string; cancelada: boolean }>; error: string | null; agenda: AjustesAgenda; tope: number; espera: string | null; sigue: string | null; hoySalieron: number; mensajes: Correo[]; respuestas: Respuesta[]; aviso?: string }
export type Hacer = (accion: Record<string, unknown>, listo?: string) => Promise<boolean>

export const fechaHora = (iso: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
export const fechaCorta = (f: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(`${f}T00:00Z`))
export const ESTADO: Record<Correo['estado'], string> = { pendiente: 'En fila', enviando: 'Saliendo', enviado: 'Enviado', respondio: 'Contestó', rebote: 'Rebotó', baja: 'No quiere más', revisar: 'Por confirmar', fallo: 'Falló' }
export const enIngles = (t: string) => /commercial message|would you|reply "no/i.test(t)
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
