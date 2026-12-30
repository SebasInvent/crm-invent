// El recorrido de cada cliente: en qué etapa está, qué sigue y a quién le toca. Todo sale de /api/oficina/estado.
const dia = (f) => new Date(`${f}T12:00:00Z`);
export const corta = (f) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'short' }).format(dia(f)).replace(/ de |\./g, ' ').trim();
const larga = (f) => new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(dia(f));
const n = (x, uno, varios) => `${x} ${x === 1 ? uno : varios}`;
const normal = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// La ruta propia: la general de su tipo, con los pasos que son solo suyos encima.
export function rutaDe(r, c) {
  const orden = r.fases.flatMap((f) => f.etapas), base = r.rutas[c.ruta], pasos = base.map((p) => ({ ...p }));
  for (const e of new Set([...Object.keys(c.propios), c.etapa])) if (!pasos.some((p) => p.etapa === e)) pasos.push({ etapa: e, nombre: r.nombres[e] });
  pasos.sort((a, b) => orden.indexOf(a.etapa) - orden.indexOf(b.etapa));
  const va = pasos.findIndex((p) => p.etapa === c.etapa);
  return pasos.map((p, i) => { const q = c.propios[p.etapa] || {}; return { etapa: p.etapa, nombre: q.nombre || p.nombre, detalle: q.detalle ?? p.detalle ?? '', estado: i < va && c.manual && p.etapa === 'anticipo' ? 'duda' : i < va ? 'hecho' : i === va ? 'aqui' : 'falta' }; });
}
const vence = (d, c) => c.fecha && (dia(c.fecha) - dia(d.captacion.hoy)) / 864e5;

function tarjeta(d, c, { el, abre, elegida }) {
  const pasos = rutaDe(d.recorrido, c), aqui = pasos.find((p) => p.estado === 'aqui'), q = vence(d, c);
  return el('button', { type: 'button', class: 'tarjeta', 'aria-current': c.id === elegida ? 'true' : null, onclick: () => abre(c.lead ? 'lead' : 'cliente', c.id) },
    el('b', {}, c.empresa), el('span', {}, c.ahora),
    el('i', { class: 'cinta', role: 'img', 'aria-label': `Paso ${pasos.indexOf(aqui) + 1} de ${pasos.length}` }, pasos.map((p) => el('i', { class: p.estado }))),
    c.fecha && el('span', { class: c.cierra && q <= 10 ? 'freno' : null }, `${c.cierra ? 'Cierra' : 'Fecha'}: ${corta(c.fecha)}`));
}

export function pipeline(d, h) {
  const { el, fase, alFase, busca, alBuscar, abiertas, alAbrir } = h, r = d.recorrido, de = (e) => r.clientes.filter((c) => c.etapa === e), total = (f) => f.etapas.reduce((a, e) => a + de(e).length, 0);
  const f = r.fases.find((x) => x.id === fase) || r.fases[1], mayor = Math.max(...r.fases.flatMap((x) => x.etapas.map((e) => de(e).length)));
  const orden = (a, b) => (a.fecha || '9').localeCompare(b.fecha || '9') || (b.puntaje || 0) - (a.puntaje || 0) || a.empresa.localeCompare(b.empresa);
  const cuerpo = el('div', { class: 'resultado' });
  const pintaCuerpo = (q) => {
    const t = normal(q.trim());
    if (t) {
      const hay = r.clientes.filter((c) => normal(c.empresa).includes(t)).sort(orden);
      return cuerpo.replaceChildren(el('h3', {}, hay.length ? n(hay.length, 'encontrada', 'encontradas') : `Ninguna empresa se llama así`), el('div', { class: 'hallados' }, hay.slice(0, 24).map((c) => el('div', {}, el('p', { class: 'sub' }, r.nombres[c.etapa]), tarjeta(d, c, h)))));
    }
    cuerpo.replaceChildren(el('ol', { class: 'columnas', style: `--n:${f.etapas.length}` }, f.etapas.map((e) => {
      const cs = de(e).sort(orden), todas = abiertas.has(e), ve = todas ? cs : cs.slice(0, 6);
      return el('li', {}, el('h3', {}, r.nombres[e], el('b', {}, String(cs.length))), cs.length ? ve.map((c) => tarjeta(d, c, h)) : el('p', { class: 'sub' }, 'Nadie aquí todavía'),
        cs.length > 6 && el('button', { type: 'button', class: 'mas-tarjetas', onclick: () => alAbrir(e) }, todas ? 'Ver menos' : `Ver ${cs.length - 6} más`));
    })));
  };
  pintaCuerpo(busca);
  const enObra = total(r.fases[2]) + total(r.fases[3]);
  return [
    el('header', { class: 'titular' }, el('h2', {}, `${n(enObra, 'cliente en marcha', 'clientes en marcha')}, ${n(total(r.fases[1]), 'venta abierta', 'ventas abiertas')} y ${n(total(r.fases[0]), 'empresa', 'empresas')} en primer contacto`), el('p', { id: 'frescura', class: 'frescura', role: 'status' }), el('button', { type: 'button', class: 'baja', onclick: () => document.querySelector('#ficha').scrollIntoView() }, 'Ver lo que te toca')),
    el('div', { class: 'viaje', role: 'group', 'aria-label': 'Fases del recorrido' }, r.fases.map((x) => el('button', { type: 'button', style: `--p:${x.etapas.length}`, 'aria-pressed': String(x.id === f.id), onclick: () => alFase(x.id) },
      el('span', { class: 'fase' }, x.nombre, el('b', {}, String(total(x)))),
      el('span', { class: 'tramo', 'aria-hidden': 'true' }, x.etapas.map((e) => el('i', { style: `--a:${de(e).length ? Math.max(.1, Math.sqrt(de(e).length / mayor)) : 0}` })))))),
    el('label', { class: 'busca' }, el('span', {}, 'Buscar una empresa'), el('input', { type: 'search', value: busca, autocomplete: 'off', oninput: (e) => { alBuscar(e.target.value); pintaCuerpo(e.target.value); } })),
    cuerpo,
  ];
}

// La lista de la derecha: a quién le toca mover cada cliente. Lo que tiene fecha va primero.
export function turnos(d, { el, abre }) {
  const r = d.recorrido, vivos = r.clientes.filter((c) => c.sigue && c.etapa !== 'por-salir' && c.etapa !== 'por-aprobar').sort((a, b) => (a.fecha || '9').localeCompare(b.fecha || '9') || a.empresa.localeCompare(b.empresa));
  const cuantos = (e, f = () => true) => r.clientes.filter((c) => c.etapa === e && f(c)).length, sies = cuantos('por-aprobar', (c) => c.toca === 'Sebastián');
  const fila = (c) => el('li', {}, el('button', { type: 'button', class: 'fila', onclick: () => abre(c.lead ? 'lead' : 'cliente', c.id) }, el('b', {}, c.empresa), el('span', { class: c.cierra && vence(d, c) <= 10 ? 'freno' : null }, c.fecha ? corta(c.fecha) : r.nombres[c.etapa]), el('span', { class: 'ancho' }, c.sigue)));
  const grupo = (titulo, quien, ver) => { const cs = vivos.filter((c) => c.toca === quien); return cs.length ? [el('h3', {}, `${titulo} (${cs.length})`), el('ul', { class: 'lista' }, cs.slice(0, ver).map(fila)), cs.length > ver && el('details', { class: 'mas' }, el('summary', {}, `Ver ${cs.length - ver} más`), el('ul', { class: 'lista' }, cs.slice(ver).map(fila)))] : []; };
  return [el('h2', {}, 'A quién le toca'), sies > 0 && el('p', { class: 'sub' }, `Aparte, ${n(sies, 'mensaje escrito espera', 'mensajes escritos esperan')} tu sí en «Primer contacto».`), ...grupo('Te toca a ti', 'Sebastián', 8), ...grupo('Le toca al cliente', 'Cliente', 6), ...grupo('Le toca a Invent', 'Invent', 4)].filter(Boolean);
}

export function camino(d, id, { el }) {
  const c = d.recorrido?.clientes.find((x) => x.id === id); if (!c) return [];
  return [
    el('div', { class: 'estado activo' }, el('p', {}, el('b', {}, `${c.ahora}.`)), c.sigue && el('p', {}, `Sigue: ${c.sigue[0].toLowerCase()}${c.sigue.slice(1)}.`), el('p', {}, { 'Sebastián': 'Te toca a ti.', Cliente: 'Le toca al cliente.', Invent: 'Le toca a Invent.' }[c.toca])),
    el('h3', {}, 'Su recorrido'), el('ol', { class: 'camino' }, rutaDe(d.recorrido, c).map((p) => el('li', { class: p.estado, 'aria-current': p.estado === 'aqui' ? 'step' : null }, el('b', {}, p.nombre), (p.estado === 'duda' || p.detalle) && el('p', {}, p.estado === 'duda' ? 'Sin confirmar en las notas.' : p.detalle)))),
    c.manual && el('p', { class: 'aviso' }, `Según las notas de Invent del ${larga(c.visto)}. Si cambió, dímelo en el chat y lo corrijo.`)];
}
