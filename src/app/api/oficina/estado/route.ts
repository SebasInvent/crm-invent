import { NextResponse } from 'next/server'
import { requireAuth, requireOrg } from '@/lib/api-auth'
import { getServiceRoleClient } from '@/lib/supabase'
import { ARCHIVO, BUCKET, PESO_MAXIMO, fechaDelEstado, firmaValida } from '@/lib/oficina'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const SIN_CACHE = { 'Cache-Control': 'private, no-store' }
const falla = (error: string, status: number) => NextResponse.json({ error }, { status, headers: SIN_CACHE })

async function guardado(): Promise<string | null> {
  const { data, error } = await getServiceRoleClient().storage.from(BUCKET).download(ARCHIVO)
  if (data) return data.text()
  // Storage responde 400 o 404 cuando el archivo o el bucket todavía no existen.
  const estado = Number((error as { originalError?: { status?: number } } | null)?.originalError?.status)
  if (estado === 400 || estado === 404) return null
  throw error ?? new Error('Storage no respondió')
}

/** Trae nombres y correos de clientes: exige sesión comprobada con Supabase y el espacio de Invent. */
export async function GET() {
  try {
    const auth = await requireAuth()
    if (auth.error) return falla('Inicia sesión para ver la oficina.', 401)
    // getSession solo lee la cookie; getUser le pregunta a Supabase si de verdad es válida.
    const svc = getServiceRoleClient()
    const { data: comprobado } = await svc.auth.getUser(auth.session.access_token)
    if (!comprobado.user || comprobado.user.id !== auth.user.id) return falla('Tu sesión venció. Vuelve a entrar.', 401)

    const org = await requireOrg()
    if (org.error) return falla('Tu cuenta no pertenece a ningún espacio.', 403)
    if (org.user.id !== comprobado.user.id) return falla('Tu sesión venció. Vuelve a entrar.', 401)
    const { data } = await (svc.from('organizations') as any).select('slug').eq('id', org.orgId).single()
    if (data?.slug !== 'invent') return falla('La oficina solo está disponible en el espacio de Invent.', 403)

    const cuerpo = await guardado()
    if (!cuerpo) return falla('La oficina todavía no tiene datos. Falta el primer envío desde el equipo de Invent.', 404)
    return new NextResponse(cuerpo, { headers: { ...SIN_CACHE, 'Content-Type': 'application/json; charset=utf-8' } })
  } catch (e) {
    console.error('[oficina] leer', e instanceof Error ? e.message : 'error')
    return falla('No se pudo leer el estado de la oficina. Intenta de nuevo en unos minutos.', 502)
  }
}

/** Recibe el estado firmado. Sin firma válida no se guarda nada, y uno viejo no reemplaza a uno nuevo. */
export async function POST(request: Request) {
  if (Number(request.headers.get('content-length')) > PESO_MAXIMO) return falla('Demasiado grande', 413)
  const cuerpo = await request.text()
  if (Buffer.byteLength(cuerpo) > PESO_MAXIMO) return falla('Demasiado grande', 413)
  if (!firmaValida({ hora: request.headers.get('x-oficina-hora'), firma: request.headers.get('x-oficina-firma'), cuerpo })) return falla('Firma no válida', 401)

  let fecha: number | null = null
  try { fecha = fechaDelEstado(JSON.parse(cuerpo)) } catch { /* se responde abajo */ }
  if (!fecha) return falla('El estado está incompleto', 422)

  try {
    const previo = await guardado()
    if (previo && (fechaDelEstado(JSON.parse(previo)) ?? 0) >= fecha) return falla('Ya hay un estado más nuevo', 409)
    const almacen = getServiceRoleClient().storage
    const subir = () => almacen.from(BUCKET).upload(ARCHIVO, Buffer.from(cuerpo), { upsert: true, contentType: 'application/json', cacheControl: '0' })
    let { error } = await subir()
    if (error) {
      const { data: bucket } = await almacen.getBucket(BUCKET)
      if (bucket) throw error
      const creado = await almacen.createBucket(BUCKET, { public: false, fileSizeLimit: PESO_MAXIMO })
      if (creado.error) throw creado.error
      ;({ error } = await subir())
      if (error) throw error
    }
    return NextResponse.json({ ok: true }, { headers: SIN_CACHE })
  } catch (e) {
    console.error('[oficina] guardar', e instanceof Error ? e.message : 'error')
    return falla('No se pudo guardar', 502)
  }
}
