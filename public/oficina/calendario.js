// El calendario: lo que sale, lo que cierra y a quién hay que volver a escribirle.
import { ESTADO } from './tablero.js?v=2917b57af5';
const dia = (f) => new Date(`${f}T12:00:00Z`), mas = (f, n) => new Date(dia(f).getTime() + n * 864e5).toISOString().slice(0, 10);
const dice = (f, o) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', ...o }).format(dia(f)), lunes = (f) => mas(f, -((dia(f).getUTCDay() + 6) % 7));
const corta = (f) => dice(f, { day: 'numeric', month: 'short' }).replace(/ de |\./g, ' ').trim();
const may = (s) => s[0].toUpperCase() + s.slice(1);
export const TIPOS = { cierre: ['Cierres', 'cierra', 'cierran'], cliente: ['Clientes', 'cliente', 'clientes'], seguimiento: ['Seguimientos', 'seguimiento', 'seguimientos'], envio: ['Envíos', 'envío', 'envíos'], aviso: ['Avisos', 'aviso', 'avisos'], festivo: ['Sin envíos', '', ''] };
export const mesDe = (f) => f.slice(0, 7);
const otroMes = (m, n) => { const x = new Date(`${m}-15T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 7); };

function chips(es, el) {
  const de = (t) => es.filter((e) => e.tipo === t), uno = (t, texto) => el('span', { class: `chip t-${t}` }, texto);
  return Object.keys(TIPOS).flatMap((t) => { const x = de(t); if (!x.length) return [];
    if (t === 'festivo') return [uno(t, x[0].titulo)];
    if (t === 'cierre') return x.length < 3 ? x.map((e) => uno(t, `Cierra ${e.titulo}`)) : [uno(t, `Cierran ${x.length} propuestas`)];
    if (t === 'envio' || x.length > 1) return [uno(t, `${x.length} ${x.length === 1 ? TIPOS[t][1] : TIPOS[t][2]}`)];
    return [uno(t, t === 'seguimiento' ? `Volver a ${x[0].titulo}` : x[0].titulo)]; });
}

export function calendario(d, { el, mes, elegido, tipos, alMes, alDia, alTipo }) {
  const hoy = d.captacion.hoy, todo = d.recorrido.calendario, ver = todo.filter((e) => tipos.has(e.tipo)), en = (f) => ver.filter((e) => e.fecha === f);
  const ini = lunes(mes ? `${mes}-01` : hoy), fin = mes ? mas(`${otroMes(mes, 1)}-01`, -1) : mas(ini, 34), dias = [], cabe = (f) => mes ? mesDe(f) === mes : f >= ini && f <= fin, base = mes || mesDe(hoy); for (let f = ini; f <= fin || dias.length % 7; f = mas(f, 1)) dias.push(f);
  const cu = (t) => todo.filter((e) => e.tipo === t && cabe(e.fecha)).length;
  const proximo = todo.find((e) => e.tipo === 'cierre' && e.fecha >= hoy), faltan = proximo && Math.round((dia(proximo.fecha) - dia(hoy)) / 864e5);
  return [
    el('header', { class: 'titular' }, el('h2', {}, proximo ? `El próximo cierre es ${proximo.titulo}, ${faltan === 0 ? 'hoy' : faltan === 1 ? 'mañana' : `en ${faltan} días`}` : 'No hay cierres por delante'), el('p', { id: 'frescura', class: 'frescura', role: 'status' }), el('button', { type: 'button', class: 'baja', onclick: () => document.querySelector('#ficha').scrollIntoView() }, 'Ver el día elegido')),
    el('div', { class: 'barra-mes' }, el('div', { class: 'paso-mes' }, el('button', { type: 'button', 'aria-label': 'Mes anterior', onclick: () => alMes(otroMes(base, mes ? -1 : 0)) }, '‹'), el('h3', { 'aria-live': 'polite' }, mes ? may(dice(`${mes}-15`, { month: 'long', year: 'numeric' })) : 'Próximas cinco semanas'), el('button', { type: 'button', 'aria-label': 'Mes siguiente', onclick: () => alMes(otroMes(base, 1)) }, '›'), mes && el('button', { type: 'button', class: 'volver-hoy', onclick: () => alMes(null) }, 'Desde hoy')),
      el('div', { class: 'filtros', role: 'group', 'aria-label': 'Qué mostrar' }, Object.entries(TIPOS).filter(([t]) => t !== 'festivo' && todo.some((e) => e.tipo === t)).map(([t, [nombre]]) => el('button', { type: 'button', class: `t-${t}`, 'aria-pressed': String(tipos.has(t)), onclick: () => alTipo(t) }, nombre, el('b', {}, String(cu(t))))))),
    el('div', { class: 'semana-rotulo', 'aria-hidden': 'true' }, ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map((x) => el('span', {}, x))),
    el('ol', { class: 'mes' }, dias.map((f) => { const es = en(f), m = d.captacion.dias[f], sobran = tipos.has('envio') && m && f >= hoy ? m.correos - m.tope : 0;
      return el('li', { class: [!cabe(f) && 'fuera', f === hoy && 'hoy', !es.length && 'vacio', es.some((e) => e.tipo === 'festivo') && 'libre'].filter(Boolean).join(' ') }, el('button', { type: 'button', 'data-dia': f, 'aria-pressed': String(f === elegido), 'aria-label': `${dice(f, { weekday: 'long', day: 'numeric', month: 'long' })}, ${es.length ? `${es.length} ${es.length === 1 ? 'asunto' : 'asuntos'}` : 'sin nada'}`, onclick: () => alDia(f) },
        el('span', { class: 'numero' }, dia(f).getUTCDate() === 1 || (!mes && f === ini) ? corta(f) : String(dia(f).getUTCDate()), el('small', {}, ` ${dice(f, { weekday: 'long' })}`), f === hoy && el('em', {}, 'Hoy')), chips(es, el), sobran > 0 && el('span', { class: 'chip sobra' }, `Sobran ${sobran} correos`))); })),
  ];
}

export function delDia(d, { el, abre, elegido }) {
  const es = d.recorrido.calendario.filter((e) => e.fecha === elegido), m = d.captacion.dias[elegido], hoy = d.captacion.hoy;
  const abrir = (e) => () => abre(d.leads.some((l) => l.id === e.id) ? 'lead' : 'cliente', e.id);
  const fila = (e) => el('li', {}, el(e.id ? 'button' : 'div', { type: e.id && 'button', class: 'fila', onclick: e.id && abrir(e) }, el('b', {}, e.titulo), e.tipo === 'envio' && el('span', { class: ['por-aprobar', 'sin-confirmar', 'rebote'].includes(e.estado) ? 'freno' : null }, [e.hora, ESTADO[e.estado]].filter(Boolean).join(' · ')), e.tipo === 'envio' ? el('span', { class: 'ancho' }, e.via === 'LinkedIn' ? 'Por LinkedIn, lo envías tú' : 'Por correo') : e.detalle && el('span', { class: 'ancho' }, e.detalle)));
  const sig = d.recorrido.calendario.filter((e) => e.fecha > elegido && e.fecha >= hoy && ['cierre', 'cliente', 'aviso'].includes(e.tipo)).slice(0, 6);
  return [el('h2', {}, may(dice(elegido, { weekday: 'long', day: 'numeric', month: 'long' }))), m && el('p', { class: `sub${m.correos > m.tope && elegido >= hoy ? ' freno' : ''}` }, `${m.correos} de ${m.tope} correos que caben ese día${m.linkedin ? ` y ${m.linkedin} por LinkedIn` : ''}.`),
    ...(es.length ? Object.entries(TIPOS).flatMap(([t, [nombre]]) => { const x = es.filter((e) => e.tipo === t); return x.length ? [el('h3', {}, t === 'festivo' ? 'Día sin envíos' : `${nombre} (${x.length})`), el('ul', { class: 'lista' }, x.map(fila))] : []; }) : [el('p', { class: 'sub' }, 'No hay nada para este día.')]),
    ...(sig.length ? [el('h3', {}, 'Lo que viene después'), el('ul', { class: 'lista' }, sig.map((e) => el('li', {}, el(e.id ? 'button' : 'div', { type: e.id && 'button', class: 'fila', onclick: e.id && abrir(e) }, el('b', {}, e.tipo === 'cierre' ? `Cierra ${e.titulo}` : e.titulo), el('span', {}, dice(e.fecha, { day: 'numeric', month: 'short' }).replace(/ de |\./g, ' ').trim())))))] : [])].filter(Boolean);
}
