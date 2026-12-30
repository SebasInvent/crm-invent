import type { Metadata, Viewport } from 'next'
import { Newsreader, Schibsted_Grotesk } from 'next/font/google'
import { Agendar } from './Agendar'
import './agendar.css'

const voz = Newsreader({ subsets: ['latin', 'latin-ext'], variable: '--voz', display: 'swap' })
const interfaz = Schibsted_Grotesk({ subsets: ['latin', 'latin-ext'], variable: '--interfaz', display: 'swap' })
type Datos = { searchParams: { l?: string; e?: string; cita?: string } }

export function generateMetadata({ searchParams }: Datos): Metadata {
  const en = searchParams.l === 'en'
  return { title: en ? 'Meet with Invent' : 'Reunión con Invent', description: en ? 'Pick a time for a video call with Sebastián Garzón, founder of Invent.' : 'Escoge una hora para una videollamada con Sebastián Garzón, fundador de Invent.', robots: { index: false } }
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, maximumScale: 5, userScalable: true, themeColor: '#F4F1EA', colorScheme: 'light' }

/** Página pública donde un cliente escoge la hora de su reunión. */
export default function PaginaAgendar({ searchParams }: Datos) {
  const uno = (x: unknown) => (typeof x === 'string' ? x : '')
  return (
    <div className={`agendar ${voz.variable} ${interfaz.variable}`} lang={searchParams.l === 'en' ? 'en' : 'es'}>
      <Agendar idioma={searchParams.l === 'en' ? 'en' : 'es'} enlace={uno(searchParams.e).slice(0, 40)} cita={uno(searchParams.cita).slice(0, 40)} />
    </div>
  )
}
