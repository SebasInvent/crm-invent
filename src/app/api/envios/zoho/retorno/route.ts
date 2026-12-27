import { NextResponse } from 'next/server'
import { ajustar, exigirInvent, panel } from '@/lib/envios/servidor'
import { canjear, cifrar, credenciales, zoho } from '@/lib/envios/zoho'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
const REMITENTE = 'sebastian@inventagency.co'

export async function GET(request: Request) {
  const url = new URL(request.url), volver = (x: string) => NextResponse.redirect(new URL(`/dashboard/envios?zoho=${x}`, request.url))
  const quien = await exigirInvent(), c = credenciales(), codigo = url.searchParams.get('code'), estado = url.searchParams.get('state')
  if ('falla' in quien || !c) return volver('sin-permiso')
  if (!codigo || !estado) return volver('cancelado')
  try {
    const a = (await panel(quien.org)).ajustes
    const vigente = a?.zoho_estado === `${quien.usuario}.${estado}` && Date.now() - Date.parse(a.zoho_estado_en ?? '') < 10 * 6e4
    await ajustar(quien.org, { zoho_estado: null, zoho_estado_en: null })
    if (!vigente) return volver('vencido')
    const f = await canjear(c, codigo, new URL('/api/envios/zoho/retorno', request.url).toString())
    if (!f.refresh_token) return volver('sin-permiso')
    const cuenta = (await zoho(f.access_token, '').cuentas()).find((x) => x.correo === REMITENTE)
    if (!cuenta) return volver('otra-cuenta')
    await ajustar(quien.org, { zoho_correo: cuenta.correo, zoho_cuenta: cuenta.id, zoho_refresh: cifrar(f.refresh_token, c.secreto), ultimo_error: null })
    return volver('listo')
  } catch (e) {
    console.error('[envios] zoho', e instanceof Error ? e.message : 'error')
    return volver('fallo')
  }
}
