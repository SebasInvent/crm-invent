import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { ajustar, exigirInvent } from '@/lib/envios/servidor'
import { credenciales, direccionDePermiso } from '@/lib/envios/zoho'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** Lleva a Zoho para que des el permiso allá. Control nunca ve tu contraseña. */
export async function GET(request: Request) {
  const quien = await exigirInvent(), volver = (x: string) => NextResponse.redirect(new URL(`/dashboard/envios?zoho=${x}`, request.url))
  if ('falla' in quien) return volver('sin-permiso')
  const c = credenciales()
  if (!c) return volver('faltan-datos')
  const estado = randomBytes(24).toString('hex')
  await ajustar(quien.org, { zoho_estado: `${quien.usuario}.${estado}`, zoho_estado_en: new Date().toISOString() })
  return NextResponse.redirect(direccionDePermiso(c, new URL('/api/envios/zoho/retorno', request.url).toString(), estado))
}
