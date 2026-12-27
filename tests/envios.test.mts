// Correr con Node 22.18+ : node --test tests/envios.test.mts
import test from 'node:test'
import assert from 'node:assert/strict'
import { abierto, espera, festivosColombia, frenos, huella, siguiente, tope, type Mensaje } from '../src/lib/envios/reglas.ts'
import { deQuien, esRebote, limpiar, tipo } from '../src/lib/envios/respuestas.ts'
import { cifrar, descifrar, Dudoso, sinEntidades, zoho } from '../src/lib/envios/zoho.ts'
import { AGENDA_INICIAL, huecos, invitacion } from '../src/lib/envios/agenda.ts'

const cuerpos = ['El menú de su web muestra otra ciudad cuando uno lo abre', 'La tienda cobra antes de pedir la sede del cliente', 'Su mapa abre la clínica equivocada desde ayer', 'Nadie recuerda los controles que tocan cada cinco meses']
const hacer = (i: number, x: Partial<Mensaje> = {}): Mensaje => {
  const m = { id: `m${i}`, empresa: `Empresa ${i}`, correo: `a@empresa${i}.com`, copia: null, pais: 'Colombia', asunto: `Asunto ${i}`, cuerpo: cuerpos[i], texto: `${cuerpos[i]}\n\nFirma`, con_direccion: false, huella: '', orden: i, no_antes: null, a_mano: false, pausa: null,
    estado: 'pendiente', aprobado_en: null, aprobado_huella: null, registro_fecha: '2027-01-13', registro: 'libre', enlace: 'x', reclamado_en: null, enviado_en: null, detalle: null, ...x } as Mensaje
  m.huella = huella(m); if (!('aprobado_huella' in x)) m.aprobado_huella = m.huella
  return m
}
const HOY = '2027-01-13' // miércoles
const a = (h: string) => new Date(`${HOY}T${h}:00-05:00`)
const f = (x: Partial<Mensaje>, hoy = HOY, bajas: string[] = []) => { const m = hacer(0, x); return frenos(m, [m], hoy, bajas).join() }

test('en regla sale; cada falta lo frena', () => {
  assert.equal(f({}), '')
  assert.match(f({ aprobado_huella: null }), /aprobación/)
  assert.match(f({ aprobado_huella: 'otra' }), /cambió/)
  assert.match(f({ registro: null, registro_fecha: null }), /CRC/)
  assert.match(f({}, '2027-01-15'), /CRC/)
  assert.match(f({ registro: 'excluido' }), /excluidos/)
  assert.match(f({ pais: 'Perú' }), /32323/)
  assert.match(f({ pais: 'Chile' }), /no hay reglas/)
  assert.match(f({ pais: 'Estados Unidos' }), /dirección postal/)
  assert.equal(f({ pais: 'Estados Unidos', con_direccion: true }), '')
  assert.match(f({ a_mano: true }), /envías tú/)
  assert.match(f({ no_antes: '2027-01-14' }), /No sale antes/)
  assert.match(f({ correo: 'a@b.com, c@d.com' }), /no es válido/)
  assert.match(f({ copia: 'x@y.com' }, HOY, ['x@y.com']), /no recibir/)
  assert.match(f({ texto: 'Hola [NOMBRE] cómo va' }), /sin llenar/)
})
test('cambiar destinatario, copia, asunto o texto anula la aprobación', () => {
  const m = hacer(0)
  for (const x of [{ correo: 'z@z.com' }, { copia: 'z@z.com' }, { asunto: 'z' }, { texto: 'z' }]) assert.notEqual(huella({ ...m, ...x }), m.huella)
})
test('no escribe dos veces a la misma empresa ni manda textos casi iguales', () => {
  const x = hacer(0), y = hacer(1, { correo: 'b@empresa0.com', cuerpo: `${cuerpos[0]} hoy`, asunto: 'Asunto 0' })
  assert.match(frenos(y, [x, y], HOY).join(), /ya está en la lista.*Asunto repetido.*Se parece/)
})
test('festivos y horarios', () => {
  for (const d of ['2027-01-11', '2027-03-22', '2027-03-26', '2027-05-10', '2027-05-31', '2027-06-07', '2027-12-08']) assert.ok(festivosColombia(2027).includes(d), d)
  assert.equal(abierto('Colombia', a('08:29')), false); assert.equal(abierto('Colombia', a('08:30')), true)
  assert.equal(abierto('Colombia', new Date('2027-01-11T10:00:00-05:00')), false)
  assert.equal(abierto('Colombia', new Date('2027-01-17T10:00:00-05:00')), false)
  assert.equal(abierto('Estados Unidos', new Date('2027-01-18T10:00:00-05:00')), false)
  assert.equal(abierto('Estados Unidos', new Date('2027-01-16T10:00:00-05:00')), false)
})
test('uno a la vez, con espera, tope y sin seguir si algo quedó dudoso', () => {
  const cola = [0, 1, 2].map((i) => hacer(i))
  assert.equal(siguiente(cola, a('10:00')).mensaje?.id, 'm0')
  assert.match(siguiente(cola, a('19:00')).motivo!, /horario/)
  const sale = hacer(3, { estado: 'enviado', enviado_en: a('10:00').toISOString() }), min = espera('m3')
  assert.ok(min >= 25 && min <= 60)
  assert.match(siguiente([...cola, sale], new Date(a('10:00').getTime() + (min - 1) * 6e4)).motivo!, /seguido/)
  assert.equal(siguiente([...cola, sale], new Date(a('10:00').getTime() + min * 6e4)).mensaje?.id, 'm0')
  const diez = Array.from({ length: 10 }, (_, i) => hacer(3, { id: `s${i}`, correo: `a@s${i}.com`, estado: 'enviado', enviado_en: a(`08:${30 + i}`).toISOString() }))
  assert.match(siguiente([...cola, ...diez], a('16:00')).motivo!, /los de hoy/)
  for (const estado of ['revisar', 'enviando'] as const) assert.match(siguiente([...cola, hacer(3, { estado })], a('10:00')).motivo!, /sin confirmar/)
  assert.equal(tope([hacer(3, { enviado_en: '2027-01-05T15:00:00Z' })], HOY), 15)
})
test('entiende las respuestas y ante la duda te las deja a ti', () => {
  for (const t of ['No', 'no.', '«No más»', 'no more', 'No, gracias', 'Por favor no me vuelvan a escribir', 'Please remove me from your list', 'unsubscribe']) assert.equal(tipo('Re: x', t), 'baja', t)
  for (const t of ['No sé si es para nosotros, ¿cuánto cuesta?', 'Sí, me interesa', 'No tenemos presupuesto este mes pero escríbame en marzo', 'Nosotros no manejamos la página, le paso el contacto', 'No hemos podido revisar, ¿podemos hablar el jueves?']) assert.equal(tipo('Re: x', t), 'respuesta', t)
  assert.equal(tipo('Respuesta automática: x', 'Vuelvo el lunes'), 'ausencia')
  assert.equal(limpiar('<div>Sí, claro &amp; gracias</div><br><blockquote>Si prefiere no recibir más</blockquote>', sinEntidades), 'Sí, claro & gracias')
  assert.equal(limpiar('No<br><br>El lun, 11 ene 2027 a las 10:00, Sebastián &lt;s@x.co&gt; escribió:<br>Hola', sinEntidades), 'No')
  assert.ok(esRebote({ de: 'mailer-daemon@zoho.com', asunto: 'x' })); assert.ok(!esRebote({ de: 'a@b.com', asunto: 'Re: su web' }))
})
test('solo reconoce a quien ya se le escribió', () => {
  const cola = [hacer(0, { estado: 'enviado', enviado_en: a('09:00').toISOString() }), hacer(1), hacer(2, { correo: 'x@gmail.com', estado: 'enviado', enviado_en: a('09:00').toISOString() })], recibido = a('11:00')
  assert.equal(deQuien({ de: 'otra@empresa0.com', asunto: 'Hola', recibido }, cola)?.id, 'm0')
  assert.equal(deQuien({ de: 'a@empresa1.com', asunto: 'Hola', recibido }, cola), null)
  assert.equal(deQuien({ de: 'y@gmail.com', asunto: 'Oferta', recibido }, cola), null)
  assert.equal(deQuien({ de: 'y@gmail.com', asunto: 'RE: Asunto 2', recibido }, cola)?.id, 'm2')
})
test('el permiso de Zoho se guarda cifrado', () => {
  const c = cifrar('secreto-123', 'clave'); assert.ok(!c.includes('secreto')); assert.equal(descifrar(c, 'clave'), 'secreto-123'); assert.throws(() => descifrar(c, 'otra'))
})
test('Zoho: un rechazo es claro, un silencio es dudoso', async () => {
  const con = (r: () => Promise<Response>) => zoho('t', '1', r as typeof fetch).enviar('a@a.co', { correo: 'b@b.co', copia: null, asunto: 'x', texto: 'y' })
  await con(async () => new Response('{}', { status: 200 }))
  await assert.rejects(con(async () => new Response('{}', { status: 400 })), (e) => !(e instanceof Dudoso))
  await assert.rejects(con(async () => new Response('', { status: 502 })), Dudoso)
  await assert.rejects(con(async () => { throw new TypeError('red') }), Dudoso)
})
test('la agenda respeta aviso, festivos, almuerzo y lo ocupado con su margen', () => {
  const libres = huecos(AGENDA_INICIAL, [{ inicio: '2027-01-15T15:00:00Z', fin: '2027-01-15T15:30:00Z' }], festivosColombia, a('10:10'))
  assert.equal(libres[0], '2027-01-14T15:30:00.000Z') // 24 h después, siguiente media hora
  const del = (d: string) => libres.map((t) => new Date(Date.parse(t) - 5 * 36e5).toISOString()).filter((t) => t.startsWith(d)).map((t) => t.slice(11, 16))
  assert.deepEqual(del('2027-01-15'), ['09:00', '11:00', '11:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'])
  assert.deepEqual(del('2027-01-16'), [])
  assert.deepEqual(huecos({ ...AGENDA_INICIAL, bloqueados: ['2027-01-14'], desde: '2027-01-14', horizonteDias: 1 }, [], festivosColombia, a('10:00')), [])
})
test('la invitación no deja meter líneas ajenas', () => {
  const t = invitacion({ id: '1', inicio: '2027-01-14T15:00:00Z', fin: '2027-01-14T15:30:00Z', nombre: 'Ana\r\nATTENDEE:mailto:x@x.com', correo: 'a@a.co', empresa: null, tema: null, idioma: 'es', sala: 'https://meet.google.com/abc' }, 's@i.co')
  assert.equal(t.split('\r\n').filter((l) => l.startsWith('ATTENDEE')).length, 1); assert.ok(t.split('\r\n').every((l) => Buffer.byteLength(l) <= 75)); assert.match(t, /DTSTART:20270114T150000Z/)
})

test('las tildes codificadas se entienden: un «no m&aacute;s» es una baja', () => {
  assert.equal(sinEntidades('&iquest;Cu&aacute;nto? Mu&ntilde;oz &Uacute;NICO &#233; &amp;aacute; &raro;'), '¿Cuánto? Muñoz ÚNICO é &aacute; &raro;')
  const t = limpiar('<p>No m&aacute;s,&nbsp;gracias</p><blockquote>Buen d&iacute;a</blockquote>', sinEntidades)
  assert.equal(t, 'No más, gracias'); assert.equal(tipo('Re: Asunto', t), 'baja')
  assert.equal(limpiar('Vale &lt;b&gt;', sinEntidades), 'Vale <b>')
})
test('lee todas las páginas hasta lo ya leído y se detiene si no hay bandeja', async () => {
  const hojas: string[] = [], t0 = Date.parse('2027-01-13T15:00:00Z')
  const pedir = (carpetas: unknown) => (async (u: string) => {
    if (u.endsWith('/folders')) return Response.json({ data: carpetas })
    const inicio = Number(new URL(u).searchParams.get('start')); hojas.push(String(inicio))
    return Response.json({ data: Array.from({ length: inicio > 200 ? 30 : 100 }, (_, i) => ({ messageId: `${inicio + i}`, fromAddress: 'a@a.co', subject: 'x', receivedTime: String(t0 - (inicio + i) * 6e4) })) })
  }) as unknown as typeof fetch
  assert.equal((await zoho('t', '1', pedir([{ folderId: '1', folderName: 'Inbox', folderType: 'Inbox' }])).entrantes(new Date(t0 - 150.5 * 6e4))).length, 150)
  assert.deepEqual(hojas, ['1', '101'])
  await assert.rejects(zoho('t', '1', pedir([])).entrantes(new Date(0)), /bandeja/)
})
