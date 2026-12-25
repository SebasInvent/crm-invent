// Correr con Node 22.18+ : node --test tests/oficina.test.mts
import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { fechaDelEstado, firmaValida, paraFirmar } from '../src/lib/oficina.ts'

const par = generateKeyPairSync('ed25519')
const llave = par.publicKey.export({ type: 'spki', format: 'der' }).toString('base64')
const ahora = 1798160000000, hora = String(ahora), cuerpo = '{"a":1}'
const firma = sign(null, Buffer.from(paraFirmar(hora, cuerpo)), par.privateKey).toString('base64')
const estado = { leads: [], etapas: [], salas: [], equipo: [], categorias: [], paises: [], descartes: [], errores: [], firmes: [], porEtapa: {}, tareas: {}, leido: '2026-12-24T20:00:00Z' }

test('acepta solo lo firmado con la llave, tal cual y a tiempo', () => {
  assert.equal(firmaValida({ hora, firma, cuerpo }, ahora, llave), true)
  assert.equal(firmaValida({ hora, firma, cuerpo: '{"a":2}' }, ahora, llave), false)
  assert.equal(firmaValida({ hora: String(ahora + 1), firma, cuerpo }, ahora, llave), false)
  assert.equal(firmaValida({ hora, firma, cuerpo }, ahora + 6 * 60_000, llave), false)
  assert.equal(firmaValida({ hora, firma, cuerpo }, ahora), false)
})
test('sin firma o con basura responde que no, sin caerse', () => {
  assert.equal(firmaValida({ hora: null, firma: null, cuerpo }, ahora, llave), false)
  assert.equal(firmaValida({ hora, firma: '¿?', cuerpo }, ahora, llave), false)
  assert.equal(firmaValida({ hora, firma, cuerpo }, ahora, 'xx'), false)
})
test('un estado incompleto no pasa', () => {
  assert.equal(fechaDelEstado(estado), Date.parse(estado.leido))
  assert.equal(fechaDelEstado({ ...estado, leads: undefined }), null)
  assert.equal(fechaDelEstado({ ...estado, leido: 'ayer' }), null)
  assert.equal(fechaDelEstado(null), null)
})
