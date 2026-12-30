// El tablero de captación: qué se ha hecho, qué sale cada día y qué falta. Todo sale de /api/oficina/estado.
export const ESTADO = { respondio: 'Respondió', enviado: 'Enviado', rebote: 'Rebotó', programado: 'Programado', provisional: 'Hora por confirmar', aprobado: 'Aprobado', 'falta-crc': 'Falta consulta CRC', 'por-aprobar': 'Falta tu sí', 'sin-confirmar': '¿Lo enviaste?', pausa: 'En pausa' };
const ORDEN = Object.keys(ESTADO), SALIDOS = ['respondio', 'enviado', 'rebote'];
const dia = (f) => new Date(`${f}T12:00:00Z`);
const dice = (f, o) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...o }).format(dia(f));
const larga = (f) => dice(f, { day: 'numeric', month: 'long' }), corta = (f) => dice(f, { day: 'numeric', month: 'short' }).replace(/ de |\./g, ' ').trim();
const miles = (n) => n.toLocaleString('es-CO'), pl = (n, uno, varios) => `${miles(n)} ${n === 1 ? uno : varios}`;

function eventos(d) {
  const de = d.leads.filter((l) => l.agenda).map((l) => ({ id: l.id, empresa: l.empresa, pais: l.pais, ...l.agenda }));
  return [...de, ...d.captacion.reservas.map((r) => ({ ...r, id: null, via: 'correo' }))].sort((a, b) => (a.hora || '99').localeCompare(b.hora || '99') || ORDEN.indexOf(a.estado) - ORDEN.indexOf(b.estado) || a.empresa.localeCompare(b.empresa));
}

function titular(d, ev) {
  const n = (e) => ev.filter((x) => e.includes(x.estado)).length, fuera = n(SALIDOS), resp = n(['respondio']), prop = d.porEtapa.propuesta;
  return `${pl(fuera, 'empresa contactada', 'empresas contactadas')}, ${resp ? pl(resp, 'respondió', 'respondieron') : 'nadie ha respondido'}${prop ? ` y hay ${pl(prop, 'propuesta en espera', 'propuestas en espera')}` : ''}`;
}

export function tablero(d, { el, medida = null }) {
  const c = d.captacion, ev = eventos(d), n = (...e) => ev.filter((x) => e.includes(x.estado)).length;
  const cifra = (valor, nombre, nota) => el('div', {}, el('dt', {}, nombre), el('dd', {}, valor), nota && el('p', {}, nota));
  const barras = (k, titulo, vacio) => {
    const max = Math.max(1, ...c.porDia.map((x) => x[k])), hay = c.porDia.filter((x) => x[k]);
    return el('div', {}, el('h3', {}, titulo), hay.length ? el('ul', { class: 'barras' }, hay.slice(-7).map((x) => el('li', {}, el('span', {}, corta(x.fecha)), el('i', { style: `width:${(x[k] / max) * 100}%` }), el('b', {}, String(x[k]))))) : el('p', { class: 'sub' }, vacio));
  };
  return [
    el('header', { class: 'titular' }, el('h2', {}, titular(d, ev)), el('p', { id: 'frescura', class: 'frescura', role: 'status' }), el('button', { type: 'button', class: 'baja', onclick: () => document.querySelector('#ficha').scrollIntoView() }, 'Ver qué nos hace falta')),
    el('dl', { class: 'cifras' },
      c.base && cifra(miles(c.base.total), 'Decisores en la base', `${miles(c.base.conCorreo)} con correo`),
      cifra(String(d.leads.filter((l) => l.puntaje >= 75).length), 'Oportunidades con 75 o más', `en ${pl(c.rondas.total, 'ronda', 'rondas')} de búsqueda`),
      cifra(String(n('aprobado', 'falta-crc', 'programado')), 'Mensajes aprobados por salir', `${n('falta-crc')} esperan la CRC`),
      cifra(String(n('por-aprobar')), 'Esperan tu sí', 'mensajes ya escritos'),
      c.creditos && cifra(miles(c.creditos.usados), 'Créditos de Bright Data', `de ${miles(c.creditos.tope)} autorizados`)),
    medida,
    el('section', { class: 'avance' }, barras('halladas', 'Oportunidades halladas por día', 'Todavía ninguna.'), barras('enviados', 'Mensajes enviados por día', 'Todavía ninguno.')),
    c.rondas.ultimas.length > 0 && el('section', {}, el('h3', {}, 'Últimas rondas de búsqueda'), el('ul', { class: 'rondas' }, c.rondas.ultimas.map((r) => el('li', {}, el('details', {}, el('summary', {}, el('b', {}, `Ronda ${r.n}`), ` ${r.turno}`, el('span', {}, corta(r.fecha))), el('p', {}, r.texto)))))),
  ].filter(Boolean);
}

// Lo que falta, por quién lo destraba. Primero lo que tiene fecha de cierre.
export function faltantes(d, { el, abre }) {
  const hoy = d.captacion.hoy, ls = d.leads.filter((l) => l.agenda), por = (a, b) => (a || '9').localeCompare(b || '9');
  const con = (e) => ls.filter((l) => l.agenda.estado === e).sort((a, b) => por(a.agenda.fecha, b.agenda.fecha) || b.puntaje - a.puntaje);
  const quedan = (f) => { const n = Math.round((dia(f) - dia(hoy)) / 864e5); return n < 0 ? 'Ya cerró' : n === 0 ? 'Cierra hoy' : n === 1 ? 'Cierra mañana' : `Quedan ${n} días`; };
  const fila = (l, der, abajo, urge) => el('li', {}, el('button', { type: 'button', class: 'fila', onclick: () => abre('lead', l.id) }, el('b', {}, l.empresa), el('span', { class: urge && 'freno' }, der), abajo && el('span', { class: 'ancho' }, abajo)));
  const grupo = (titulo, nota, items, hacer, ver = 5) => items.length ? [el('h3', {}, `${titulo} (${items.length})`), nota && el('p', { class: 'sub' }, nota), el('ul', { class: 'lista' }, items.slice(0, ver).map(hacer)), items.length > ver && el('details', { class: 'mas' }, el('summary', {}, `Ver ${items.length - ver} más`), el('ul', { class: 'lista' }, items.slice(ver).map(hacer)))] : [];
  const cierres = ls.filter((l) => l.falta && l.cierre >= hoy).sort((a, b) => por(a.cierre, b.cierre));
  const cuando = (l) => l.agenda.fecha ? larga(l.agenda.fecha) : 'Sin fecha', via = (l) => l.agenda.via === 'LinkedIn' ? 'LinkedIn' : 'Correo';
  return [el('h2', {}, 'Qué nos hace falta'),
    ...grupo('Propuestas por entregar', null, cierres, (l) => fila(l, l.cierre ? `${larga(l.cierre)}` : 'Sin cierre', `${l.cierre ? `${quedan(l.cierre)}. ` : ''}${l.falta}`, l.cierre && (dia(l.cierre) - dia(hoy)) / 864e5 <= 7), 4),
    ...grupo('Mensajes que esperan tu sí', 'Ya están escritos. Ábrelos para leerlos.', con('por-aprobar'), (l) => fila(l, cuando(l), via(l))),
    ...grupo('Confirmar si los enviaste', 'Eran por LinkedIn y su día ya pasó.', con('sin-confirmar'), (l) => fila(l, cuando(l), via(l))),
    ...grupo('Consultar en la CRC', 'Se consulta el mismo día del envío. Entra Sebastián.', con('falta-crc'), (l) => fila(l, cuando(l), null)),
    ...grupo('Aprobados sin fecha', null, ls.filter((l) => ['aprobado', 'falta-crc'].includes(l.agenda.estado) && !l.agenda.fecha), (l) => fila(l, via(l), null)),
    ...d.errores.map((e) => el('p', { class: 'aviso freno' }, `${e}.`)),
  ].filter(Boolean);
}
