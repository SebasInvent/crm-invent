// La interfaz: rótulos, ficha y recorrido. Todo sale de /api/oficina/estado.
import { tablero, faltantes, ESTADO } from './tablero.js?v=2917b57af5';
import { pipeline, turnos, camino } from './pipeline.js?v=2917b57af5';
import { calendario, delDia, TIPOS } from './calendario.js?v=2917b57af5';
import { medidor } from './medidor.js?v=2917b57af5';
const $ = (s) => document.querySelector(s);
const ficha = $('#ficha'), globo = $('#globo');
const el = (t, p = {}, ...h) => { const e = document.createElement(t); for (const [k, v] of Object.entries(p)) if (v != null && v !== false) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...h.flat().filter((x) => x != null && x !== false)); return e; };
const fecha = (f) => new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' }).format(new Date(`${f}T12:00:00`));
let d, escena = null, pestana = 'hoy', actual = null;
const cal = { mes: null, dia: null, tipos: new Set(Object.keys(TIPOS)) }, pipe = { busca: '', abiertas: new Set() }, cuenta = { responden: 3.5, compran: 10 };
const guarda = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch { return null; } };
let modo = guarda('modo') || 'pipeline';
pipe.fase = guarda('fase') || 'venta';

const persona = (id) => d.equipo.find((p) => p.id === id), etapa = (id) => d.etapas.find((e) => e.id === id);
const abre = (tipo, id) => { location.hash = tipo ? `${tipo}/${id}` : ''; if (!tipo) pinta(); };
const boton = (tipo, id, ...h) => el('button', { type: 'button', class: 'fila', onclick: () => abre(tipo, id) }, h.filter(Boolean));
const lista = (items) => el('ul', { class: 'lista' }, items.filter(Boolean).map((i) => el('li', {}, i)));
const volver = () => el('button', { type: 'button', class: 'volver', onclick: () => abre() }, '‹ Volver');
const puntos = (l) => l.revisado?.puntaje ?? l.puntaje;
const filaLead = (l) => boton('lead', l.id, el('b', {}, l.empresa), el('em', {}, puntos(l) ? String(puntos(l)) : ''), el('span', {}, `${l.pais} · ${etapa(l.etapa).nombre}`), el('span', {}, !puntos(l) ? 'sin puntaje' : l.revisado ? `antes ${l.puntaje}` : d.revisadas ? 'sin revisar' : ''));
const filaPersona = (p) => boton('persona', p.id, el('b', {}, p.nombre), el('span', {}, d.tareas[p.id].ahora ? 'Trabajando ahora' : d.tareas[p.id].activo ? 'Con trabajo' : 'En pausa'), el('span', { class: 'ancho' }, p.cargo));

const TITULO = { programado: 'Mensaje programado', enviado: 'Mensaje enviado', respondio: 'Mensaje enviado. Ya respondió', rebote: 'El correo rebotó', baja: 'Pidió no recibir más' };
const VISTAS = {
  hoy: () => [
    el('h2', {}, `${d.porEtapa.aprobado} ${d.porEtapa.aprobado === 1 ? 'correo aprobado' : 'correos aprobados'} y ${d.contactados ? `${d.contactados} ${d.contactados === 1 ? 'enviado' : 'enviados'}` : 'ninguno enviado'}`),
    el('p', { class: 'sub' }, d.atasco ? `Hay ${d.leads.length} empresas en el recorrido. Lo que más se acumula está en «${etapa(d.atasco).nombre}»: ${d.porEtapa[d.atasco]}.` : 'Todavía no hay leads en la lista.'),
    el('h3', {}, 'Para que salgan los próximos mensajes'),
    lista([
      boton('persona', 'sebastian', el('b', {}, 'Aprobar los mensajes'), el('em', {}, String(d.porEtapa.mensaje)), el('span', {}, 'Le toca a Sebastián')),
      boton('persona', 'olga', el('b', {}, 'Quitar los frenos'), el('em', {}, String(d.frenados)), el('span', {}, 'Los revisa Olga')),
      d.porEtapa.calificado > 0 && boton('persona', 'lucia', el('b', {}, 'Escribir los que faltan'), el('em', {}, String(d.porEtapa.calificado)), el('span', {}, 'Los escribe Lucía')),
    ]),
    el('h3', {}, 'Las cinco mejores hoy'), lista(d.leads.slice(0, 5).map(filaLead)),
  ],
  clientes: () => [
    el('h2', {}, d.categorias[0] && !d.categorias[0].pocas ? `Por ahora, los mejores clientes son ${d.categorias[0].nombre.toLowerCase()}` : 'Todavía hay muy pocas empresas para decidir'),
    el('p', { class: 'sub' }, `Los puntajes van de 0 a 100 y miden qué tan clara es la necesidad y si se puede llegar a quien decide. ${d.porEtapa.cliente ? '' : 'Todavía no hay ventas para comprobarlo.'}`),
    ...(d.revisadas ? [el('div', { class: 'estado' }, el('p', {}, el('b', {}, `Bruno revisó las ${d.revisadas} con más rigor y solo ${d.firmes.length} siguen en 75 o más: `), `${d.firmes.join(', ')}. En las demás, el contacto o el presupuesto estaban supuestos.`))] : []),
    ...[['Por tipo de empresa', d.categorias], ['Por país', d.paises]].flatMap(([t, g]) => [el('h3', {}, t), el('ul', { class: 'lista' }, g.map((c) => el('li', {}, el('div', { class: 'fila' }, el('b', {}, c.nombre), el('em', {}, String(c.revisado ?? c.promedio)), el('span', {}, `${c.leads} ${c.leads === 1 ? 'empresa' : 'empresas'}${c.justos ? `, ${c.justos} ${c.justos === 1 ? 'pasó' : 'pasaron'} justo` : ''}${c.pocas ? '. Muy pocas para comparar' : ''}${c.revisado ? `. Antes de la revisión: ${c.promedio}` : ''}`), el('div', { class: 'barra' }, el('i', { style: `width:${c.revisado ?? c.promedio}%` }))))))]),
    el('h3', {}, 'Todas las empresas'), lista(d.leads.map(filaLead)),
    ...(d.descartes.length ? [el('h3', {}, 'Descartadas'), el('ul', { class: 'habilidades' }, d.descartes.map((x) => el('li', {}, el('b', {}, x.empresa), el('p', { class: 'sub' }, x.motivo))))] : []),
  ],
  equipo: () => [
    el('h2', {}, `Un equipo de ${d.equipo.length}, con una persona real`),
    el('p', { class: 'sub' }, 'Sebastián es la persona. Los demás son agentes de IA con un oficio, una forma de ser y un límite. Su puesto se ilumina de azul solo si tienen trabajo.'),
    ...d.salas.flatMap((s) => [el('h3', {}, s.nombre), lista(d.equipo.filter((p) => p.sala === s.id).map(filaPersona))]),
  ],
};
const DETALLE = {
  persona: (id) => { const p = persona(id), t = d.tareas[id]; if (!p) return null;
    const suyos = { porAprobar: (l) => l.etapa === 'mensaje', mensaje: (l) => l.etapa === 'mensaje', calificado: (l) => l.etapa === 'calificado', verificado: (l) => l.dias > 21, frenos: (l) => l.freno }[p.mira];
    const hay = suyos ? d.leads.filter(suyos) : [];
    return [volver(), el('h2', {}, p.nombre), el('p', { class: 'sub' }, p.humano ? p.cargo : `${p.cargo}. Agente de IA`),
      el('div', { class: `estado${t.activo ? ' activo' : ''}` }, t.ahora && el('p', {}, el('b', {}, 'Trabajando ahora')), el('p', {}, t.texto)),
      ...(t.historial?.length ? [el('h3', {}, 'Lo último que hizo'), el('ul', { class: 'habilidades' }, t.historial.slice(0, 4).map((a) => el('li', {}, a.hizo, el('p', { class: 'sub' }, new Date(a.fecha).toLocaleString('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })))))] : []),
      el('h3', {}, 'Qué hace'), el('p', {}, p.mision),
      el('h3', {}, 'Cómo es'), el('p', {}, p.personalidad),
      ...(p.ejemplo ? [el('h3', {}, 'Cómo habla'), el('p', {}, p.voz), el('p', { class: 'cita' }, p.ejemplo)] : []),
      el('h3', {}, 'Qué sabe hacer'), el('ul', { class: 'habilidades' }, p.habilidades.map((h) => el('li', {}, h))),
      el('h3', {}, 'Lo que nunca hace'), el('p', {}, p.nunca),
      el('h3', {}, 'De dónde recibe y a quién entrega'), el('p', {}, `Recibe: ${p.recibe[0].toLowerCase()}${p.recibe.slice(1)}.`), lista([filaPersona(persona(p.entrega))]),
      ...(p.hoy || p.falta ? [el('h3', {}, 'Qué es real hoy'), p.hoy && el('p', {}, p.hoy), p.falta && el('p', { class: 'freno' }, `Falta: ${p.falta[0].toLowerCase()}${p.falta.slice(1)}`)] : []),
      ...(hay.length ? [el('h3', {}, p.mira === 'frenos' ? 'Empresas frenadas' : 'En su mesa'), lista(hay.map(filaLead))] : [])]; },
  sala: (id) => { const s = d.salas.find((x) => x.id === id); if (!s) return null; const ls = d.leads.filter((l) => s.etapas.includes(l.etapa));
    return [volver(), el('h2', {}, s.nombre), el('p', { class: 'cita' }, s.pregunta), el('h3', {}, 'Quién trabaja aquí'), lista(d.equipo.filter((p) => p.sala === id).map(filaPersona)),
      ...(s.etapas.length ? [el('h3', {}, 'Qué sale de esta sala'), el('ul', { class: 'habilidades' }, s.etapas.map((e) => el('li', {}, `${etapa(e).nombre}: ${etapa(e).sale[0].toLowerCase()}${etapa(e).sale.slice(1)}`))), el('h3', {}, 'Empresas en esta sala'), ls.length ? lista(ls.map(filaLead)) : el('p', { class: 'sub' }, 'Ninguna por ahora.')] : [])]; },
  etapa: (id) => { const e = etapa(id); if (!e) return null; const ls = d.leads.filter((l) => l.etapa === id);
    return [volver(), el('h2', {}, e.nombre), el('p', { class: 'sub' }, `Para salir de aquí: ${e.sale[0].toLowerCase()}${e.sale.slice(1)}.`), el('h3', {}, ls.length ? `${ls.length} ${ls.length === 1 ? 'empresa' : 'empresas'}` : 'Ninguna empresa por ahora'), ls.length && lista(ls.map(filaLead))]; },
  cliente: (id) => { const c = d.recorrido?.clientes.find((x) => x.id === id); if (!c) return null;
    return [volver(), el('h2', {}, c.empresa), el('p', { class: 'sub' }, [c.pais, d.recorrido.nombres[c.etapa]].filter(Boolean).join(' · ')), ...camino(d, id, { el })]; },
  lead: (id) => { const l = d.leads.find((x) => x.id === id); if (!l) return null;
    return [volver(), el('h2', {}, l.empresa), el('p', { class: 'sub' }, [l.ciudad, puntos(l) ? `${puntos(l)} puntos` : 'Sin puntaje', etapa(l.etapa).nombre].join(' · ')),
      l.revisado && el('p', { class: 'sub' }, `Bruno lo bajó de ${l.puntaje} a ${l.revisado.puntaje}. ${l.revisado.razon}`),
      l.agenda && el('div', { class: `estado${['enviado', 'respondio', 'programado'].includes(l.agenda.estado) ? ' activo' : ''}` }, el('p', {}, el('b', {}, ESTADO[l.agenda.estado]), `. ${[l.agenda.via === 'LinkedIn' ? 'Por LinkedIn, lo envía Sebastián' : 'Por correo', l.agenda.fecha ? fecha(l.agenda.fecha) : 'sin fecha todavía', l.agenda.hora].filter(Boolean).join(', ')}.`), l.cierre && el('p', {}, `Cierra el ${fecha(l.cierre)}.`), l.falta && el('p', {}, `Falta: ${l.falta[0].toLowerCase()}${l.falta.slice(1)}.`)),
      ...camino(d, id, { el }),
      l.freno && el('div', { class: 'estado' }, el('p', { class: 'freno' }, `${l.freno.replace(/\.$/, '')}.`)),
      ...(l.necesidad ? [el('h3', {}, 'Qué necesita'), el('p', {}, l.necesidad)] : []),
      ...(l.senal ? [el('h3', {}, 'La señal'), el('p', {}, l.senal), el('p', { class: 'sub' }, l.fecha && `Vista el ${fecha(l.fecha)}. `, l.evidencia && el('a', { href: l.evidencia, target: '_blank', rel: 'noreferrer noopener' }, 'Abrir la evidencia'))] : []),
      l.hallazgo && el('h3', {}, 'Lo que encontramos'), l.hallazgo && el('p', {}, l.hallazgo),
      el('h3', {}, 'Quién decide'), el('p', {}, [l.decisor, l.cargo].filter(Boolean).join(', ') || 'Todavía no está confirmado.'), l.contacto && el('p', { class: 'sub' }, l.contacto),
      ...(l.mensaje ? [el('h3', {}, TITULO[l.cola?.estado] || (l.agenda?.estado === 'pausa' ? 'Mensaje en pausa' : l.etapa === 'aprobado' ? 'Mensaje aprobado, sin enviar' : 'Mensaje listo, falta tu aprobación')), l.cola?.sale && el('p', { class: 'sub' }, `${l.cola.estado === 'pendiente' ? 'Sale' : 'Salió'} el ${fecha(l.cola.sale.fecha)} a las ${l.cola.sale.hora}, si no tiene frenos`), l.asunto && el('p', { class: 'sub' }, `Asunto: ${l.asunto}`), el('div', { class: 'mensaje' }, l.mensaje)] : [el('h3', {}, 'Mensaje'), el('p', { class: 'sub' }, 'Todavía no está escrito.')])]; },
};

function pinta() {
  const [tipo, id] = decodeURIComponent(location.hash.slice(1)).split('/');
  const det = DETALLE[tipo]?.(id); actual = det ? { tipo, id } : null;
  const cont = det || lateral() || [el('nav', { class: 'pestanas', 'aria-label': 'Vistas' }, [['hoy', 'Hoy'], ['clientes', 'Mejores clientes'], ['equipo', 'Equipo']].map(([k, n]) => el('button', { type: 'button', 'aria-current': String(pestana === k), onclick: () => { pestana = k; pinta(); } }, n))), ...VISTAS[pestana](), ...d.errores.map((e) => el('p', { class: 'aviso freno' }, `${e}.`)), el('p', { class: 'aviso' }, `Datos del ${new Date(d.leido).toLocaleString('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}. Esta oficina no envía nada por su cuenta.`)];
  ficha.replaceChildren(...cont.filter(Boolean)); ficha.scrollTop = 0;
  const caja = $('.taller'), abria = document.body.classList.contains('detalle'); // en celular todo baja en una sola columna: se recuerda dónde ibas
  if (det && !abria) antes = caja.scrollTop;
  document.body.classList.toggle('detalle', Boolean(det)); pintaTablero(); if (det) caja.scrollTop = 0; else if (abria) caja.scrollTop = antes;
  document.querySelectorAll('.rotulo').forEach((r) => r.setAttribute('aria-pressed', String(actual?.tipo === 'sala' && r.dataset.id === actual.id)));
  if (escena) { if (actual && actual.tipo !== 'etapa') escena.elegir(actual); else escena.general(); }
  senala(null);
}
const lateral = () => modo === 'pipeline' ? turnos(d, { el, abre }) : modo === 'calendario' ? delDia(d, { el, abre, elegido: cal.dia }) : modo === 'tablero' ? faltantes(d, { el, abre }) : null;
function pintaTablero() {
  if (modo === 'oficina') return;
  const t = $('#tablero'), y = t.scrollTop, elegida = actual ? actual.id : null, foco = (q) => $(`#tablero ${q}`)?.focus({ preventScroll: true });
  cal.dia ??= d.captacion.hoy;
  const VISTA = {
    pipeline: () => pipeline(d, { el, abre, elegida, ...pipe, alFase: (f) => { pipe.fase = f; pipe.busca = ''; guarda('fase', f); pintaTablero(); foco('.viaje [aria-pressed="true"]'); }, alBuscar: (q) => { pipe.busca = q; }, alAbrir: (e) => { pipe.abiertas.has(e) ? pipe.abiertas.delete(e) : pipe.abiertas.add(e); pintaTablero(); } }),
    calendario: () => calendario(d, { el, mes: cal.mes, elegido: cal.dia, tipos: cal.tipos, alMes: (m) => { cal.mes = m; pintaTablero(); foco('.paso-mes button'); }, alDia: (f) => { cal.dia = f; actual ? abre() : pinta(); foco(`[data-dia="${f}"]`); if (innerWidth <= 860) ficha.scrollIntoView(); }, alTipo: (k) => { cal.tipos.has(k) ? cal.tipos.delete(k) : cal.tipos.add(k); pintaTablero(); foco(`.filtros .t-${k}`); } }),
    tablero: () => tablero(d, { el, medida: medidor(d, { el, cuenta }) }),
  };
  t.replaceChildren(...VISTA[modo]().filter(Boolean)); t.scrollTop = y; frescura();
}
// Qué tan viejos son los datos: si el computador que los manda se apaga, la pantalla lo dice.
function frescura() {
  const e = $('#frescura'); if (!e) return;
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(d.leido)) / 6e4)), viejo = m >= 30;
  e.classList.toggle('viejo', viejo);
  e.textContent = m < 1 ? 'En vivo. Actualizado hace unos segundos' : m < 60 ? `${viejo ? 'Sin datos nuevos desde hace' : 'Actualizado hace'} ${m} min` : `Sin datos nuevos desde hace ${m < 2880 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} días`}. Revisa que el computador de Invent esté encendido`;
}
function cambia(m) {
  modo = !d?.captacion ? 'oficina' : !d.recorrido && ['pipeline', 'calendario'].includes(m) ? 'tablero' : m; guarda('modo', modo);
  document.body.classList.toggle('en-tablero', modo !== 'oficina'); $('#recorrido').hidden = ['pipeline', 'calendario'].includes(modo); $('#tablero').scrollTop = 0;
  $('#tablero').setAttribute('aria-label', { pipeline: 'Pipeline de clientes', calendario: 'Calendario', tablero: 'Captación de clientes' }[modo] || '');
  document.querySelectorAll('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
  if (modo === 'oficina' && !escena && !montando) montar3d();
  if (modo === 'oficina' && atrasada) return location.reload();
  pinta(); if (modo === 'oficina') dispatchEvent(new Event('resize'));
}
let antes = 0, sobre = null, montando = false, atrasada = false;
function senala(u) { // un solo globo: el de quien tocas o, si no, el de quien elegiste
  sobre = u || (actual?.tipo === 'persona' || actual?.tipo === 'lead' ? { tipo: actual.tipo, id: actual.id } : null);
  const l = sobre?.tipo === 'lead' && d.leads.find((x) => x.id === sobre.id), p = sobre?.tipo === 'persona' && persona(sobre.id);
  globo.hidden = !(l || p) || (!u && innerWidth <= 860); /* en celular la ficha ya lo dice y el globo taparía la cara */ if (p) globo.replaceChildren(el('b', {}, `${p.nombre}, ${p.cargo[0].toLowerCase()}${p.cargo.slice(1)}`), d.tareas[p.id].texto); else if (l) globo.replaceChildren(el('b', {}, l.empresa), `${puntos(l) ? `${puntos(l)} puntos` : 'Sin puntaje'} · ${l.pais}`);
  coloca();
}
function coloca() {
  if (!escena) return;
  const W = $('#lienzo').clientWidth;
  const puestos = []; // si dos rótulos se tapan, el segundo sube
  document.querySelectorAll('.rotulo').forEach((r) => {
    const p = escena.puntoSala(r.dataset.id), w = r.offsetWidth, h = r.offsetHeight; let y = p.y;
    if (p.ve) { for (let i = 0; i < 4; i++) { const t = puestos.find((q) => Math.abs(q.x - p.x) < (q.w + w) / 2 + 3 && Math.abs(q.y - y) < h + 3); if (!t) break; y = t.y - h - 3; } y = Math.max(y, h / 2 + 4); puestos.push({ x: p.x, y, w }); }
    r.style.visibility = p.ve ? 'visible' : 'hidden'; r.style.transform = `translate(${p.x}px, ${y}px) translate(-50%, -50%)`;
  });
  if (!globo.hidden && sobre) { const p = sobre.tipo === 'persona' ? escena.puntoPersona(sobre.id) : escena.puntoLead(sobre.id); if (p) { const m = globo.offsetWidth / 2 + 8; globo.style.visibility = p.ve ? 'visible' : 'hidden'; globo.style.transform = `translate(${Math.min(Math.max(p.x, m), W - m)}px, ${Math.max(p.y - 10, globo.offsetHeight + 8)}px) translate(-50%, -100%)`; } }
}
const recorrido = () => $('#recorrido').replaceChildren(el('ol', {}, d.etapas.map((e) => el('li', {}, el('button', { type: 'button', class: [d.porEtapa[e.id] && 'hay', d.atasco === e.id && 'atasco'].filter(Boolean).join(' '), onclick: () => abre('etapa', e.id) }, el('b', {}, String(d.porEtapa[e.id])), e.nombre)))));
const plano = (si) => { document.body.classList.toggle('sin3d', si); $('#plano').setAttribute('aria-pressed', String(si)); $('#plano').textContent = si ? 'Ver en 3D' : 'Sin 3D'; };

async function abrir() {
  try { const r = await fetch('/api/oficina/estado'); if (!r.ok) { const falla = await r.json().catch(() => ({})); $('#cargando').textContent = falla.error || 'No se pudo leer el estado de la oficina. Vuelve a cargar la página.'; return; } d = await r.json(); } catch { $('#cargando').textContent = 'No se pudo leer el estado de la oficina. Vuelve a cargar la página.'; return; }
  $('.modos').hidden = !d.captacion; document.querySelectorAll('[data-modo="pipeline"], [data-modo="calendario"]').forEach((b) => { b.hidden = !d.recorrido; }); recorrido(); cambia(modo);
  const firma = (x) => JSON.stringify([x.leads, x.tareas, x.captacion, x.recorrido, x.correo]); let vista = firma(d);
  const revisa = async () => {
    if (document.hidden) return;
    try {
      const r = await fetch('/api/oficina/estado'); if (!r.ok) return;
      const n = await r.json(), igual = firma(n) === vista;
      if (igual) { d.leido = n.leido; frescura(); return; }
      vista = firma(n);
      if (modo === 'oficina') return location.reload(); // la escena 3D se arma una sola vez con los datos
      d = n; atrasada = Boolean(escena); const y = ficha.scrollTop, caja = $('.taller'), z = caja.scrollTop; recorrido(); pinta(); ficha.scrollTop = y; caja.scrollTop = z;
    } catch { frescura(); /* se reintenta en la próxima vuelta */ }
  };
  setInterval(revisa, 15000); document.addEventListener('visibilitychange', revisa);
}
async function montar3d() {
  montando = true;
  try {
    const { montar } = await import('./escena.js?v=2917b57af5');
    escena = await montar($('#lienzo'), d, { alElegir: (u) => abre(u.tipo, u.id), alPasar: senala, quieto: matchMedia('(prefers-reduced-motion: reduce)').matches });
    $('#rotulos').replaceChildren(...d.salas.map((s) => el('button', { type: 'button', class: 'rotulo', 'data-id': s.id, 'aria-pressed': 'false', onclick: () => abre('sala', s.id) }, s.nombre)));
    escena.alDibujar(coloca); window.oficina = escena; pinta(); $('#cargando').remove();
  } catch (e) { console.error(e); plano(true); $('#plano').hidden = true; $('#cargando').textContent = 'Este equipo no pudo abrir el 3D. Toda la información está abajo.'; }
  montando = false;
}
addEventListener('hashchange', () => { pinta(); if (actual) ficha.focus({ preventScroll: true }); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && actual) abre(); });
$('#general').addEventListener('click', () => abre());
$('#plano').addEventListener('click', () => plano(!document.body.classList.contains('sin3d')));
document.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => cambia(b.dataset.modo)));
document.body.classList.toggle('en-crm', self !== top);
abrir();
