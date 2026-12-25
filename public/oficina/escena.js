// La casa-taller a la luz de la mañana. Solo trabaja quien tiene trabajo real.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { taller } from './taller.js?v=842084a624';

const SALA = { radar: [-10.4, -4.55, 6.9], analisis: [-4.2, -4.55, 5.3], narrativa: [2.1, -4.55, 7.1], direccion: [9.85, -4.55, 8.2], contacto: [8.95, 4.75, 10], cierre: [-0.7, 4.75, 9.1], mercadeo: [-9.6, 4.75, 8.5] };
const PARADA = { senal: [-11.5, -0.95], verificado: [-8.6, -0.95], calificado: [-4.1, -0.95], mensaje: [1.6, -0.95], aprobado: [8.2, -0.95], contactado: [9.6, 1.25], reunion: [5.8, 1.25], propuesta: [0.4, 1.25], cliente: [-4.6, 1.25] };
const PAIS = { 'Estados Unidos': 0x2f5786, Colombia: 0xe0a02e, Perú: 0xbe5a35, Chile: 0x7b3040 };
const SOL = new THREE.Vector3(1, -0.86, 0.52).normalize(), CIAN = 0x00d4ff;

function degradado(paradas) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); paradas.forEach(([t, k]) => g.addColorStop(t, k)); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); }

// Cada carpeta es un lead real, parada en su etapa.
function carpetas(s, datos) {
  const f = new THREE.Shape([[-0.16, 0], [0.16, 0], [0.16, 0.37], [0.02, 0.37], [-0.02, 0.42], [-0.13, 0.42], [-0.16, 0.39]].map((p) => new THREE.Vector2(...p)));
  const tapa = new THREE.ExtrudeGeometry(f, { depth: 0.035, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), hoja = new THREE.BoxGeometry(0.27, 0.34, 0.014).translate(0, 0.215, 0.054);
  const g = new THREE.Shape([[-0.165, 0], [0.165, 0], [0.165, 0.2], [0.09, 0.265], [-0.165, 0.265]].map((p) => new THREE.Vector2(...p))), solapa = new THREE.ExtrudeGeometry(g, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2 }).translate(0, 0, 0.075);
  const largo = 0.4 / -SOL.y, dx = SOL.x * largo, dz = SOL.z * largo, n = datos.leads.length;
  const sombra = new THREE.BufferGeometry(); sombra.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0.17 + dx, 0, dz, -0.17 + dx, 0, dz], 3)); sombra.setAttribute('color', new THREE.Float32BufferAttribute([0.2, 0.12, 0.07, 0.42, 0.2, 0.12, 0.07, 0.42, 0.2, 0.12, 0.07, 0.12, 0.2, 0.12, 0.07, 0.12], 4)); sombra.setIndex([0, 2, 1, 0, 3, 2]);
  const cartulina = new THREE.MeshLambertMaterial(), lomos = new THREE.InstancedMesh(tapa, cartulina, Math.max(n, 1)), frentes = new THREE.InstancedMesh(solapa, cartulina, Math.max(n, 1)), hojas = new THREE.InstancedMesh(hoja, new THREE.MeshLambertMaterial({ color: 0xfffaf0 }), Math.max(n, 1));
  const pisa = new THREE.InstancedMesh(sombra, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), Math.max(n, 1));
  for (const m of [lomos, frentes, hojas, pisa]) { m.count = n; m.frustumCulled = false; s.add(m); }
  const o = new THREE.Object3D(), color = new THREE.Color(), cuenta = {}, sitio = {}, toques = [];
  datos.leads.forEach((l, i) => {
    const k = (cuenta[l.etapa] = (cuenta[l.etapa] ?? -1) + 1), total = datos.porEtapa[l.etapa], ancho = total > 12 ? 10 : 6, [px, pz] = PARADA[l.etapa], prof = Math.floor(k / ancho);
    const x = px + ((k % ancho) - (Math.min(total, ancho) - 1) / 2) * 0.43, z = pz + (pz < 0 ? 0.36 + prof * 0.36 : -0.4 - prof * 0.36);
    sitio[l.id] = { i, x, z, giro: Math.sin(i * 12.9) * 0.16, alza: 0 }; lomos.setColorAt(i, color.set(PAIS[l.pais] ?? 0x8e8c86)); frentes.setColorAt(i, color);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.32), new THREE.MeshBasicMaterial({ visible: false })); t.position.set(x, 0.28, z); t.userData = { tipo: 'lead', id: l.id }; s.add(t); toques.push(t);
  });
  const pon = (c) => { o.position.set(c.x, 0.025 + c.alza, c.z); o.rotation.set(-0.06, c.giro, 0); o.updateMatrix(); lomos.setMatrixAt(c.i, o.matrix); frentes.setMatrixAt(c.i, o.matrix); hojas.setMatrixAt(c.i, o.matrix); o.position.y = 0.032; o.rotation.set(0, 0, 0); o.updateMatrix(); pisa.setMatrixAt(c.i, o.matrix); lomos.instanceMatrix.needsUpdate = frentes.instanceMatrix.needsUpdate = hojas.instanceMatrix.needsUpdate = pisa.instanceMatrix.needsUpdate = true; };
  Object.values(sitio).forEach(pon); return { sitio, toques, pon };
}

// Flores del guayacán que caen: ambiente, no trabajo.
function petalos(s) {
  const N = 16, m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.045, 6), new THREE.MeshBasicMaterial({ color: 0xf2b41c, side: THREE.DoubleSide }), N), o = new THREE.Object3D(); m.frustumCulled = false; s.add(m);
  return (t) => { for (let i = 0; i < N; i++) { const k = (t * 0.07 + i * 0.618) % 1, a = i * 2.4; o.position.set(13.05 + Math.cos(a) * 1.1 + Math.sin(t * 0.9 + i) * 0.22 - k * 0.7, 2.7 * (1 - k) + 0.03, 6.75 + Math.sin(a) * 0.9 + Math.cos(t * 0.7 + i * 2) * 0.2); o.rotation.set(t * 1.3 + i, t * 0.8 + i * 2, 0); o.scale.setScalar(Math.min(1, k * 12, (1 - k) * 12)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
}

export async function montar(lienzo, datos, { alElegir, alPasar, quieto = false }) {
  const { grupo, gente, pantallas } = await taller();
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0;
  const s = new THREE.Scene(); s.add(grupo, new THREE.HemisphereLight(0xdfeaff, 0xcbb08a, 1.9));
  const sol = new THREE.DirectionalLight(0xffe0b4, 3.2); sol.position.copy(SOL).multiplyScalar(-20); s.add(sol);
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 160), ctl = new OrbitControls(cam, lienzo);
  Object.assign(ctl, { enableDamping: !quieto, dampingFactor: 0.08, minDistance: 6, maxDistance: 120, minPolarAngle: 0.3, maxPolarAngle: 1.22, minAzimuthAngle: -0.95, maxAzimuthAngle: 0.8, zoomSpeed: 0.7 });
  const plano = (w, h, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; };
  s.add(plano(46, 32, new THREE.MeshBasicMaterial({ map: degradado([[0, 'rgba(70,45,20,.42)'], [0.62, 'rgba(70,45,20,.26)'], [0.82, 'rgba(70,45,20,.07)'], [1, 'rgba(70,45,20,0)']]), transparent: true, depthWrite: false, toneMapped: false }), 1.2, -0.68, 1));

  const tocables = [], invisible = new THREE.MeshBasicMaterial({ visible: false });
  for (const [id, [x, z, w]] of Object.entries(SALA)) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 5.7), invisible); p.position.set(x, 0, z); p.userData = { tipo: 'sala', id }; s.add(p); tocables.push(p); }
  const brillo = degradado([[0, 'rgba(0,212,255,.6)'], [0.4, 'rgba(0,212,255,.2)'], [1, 'rgba(0,212,255,0)']]);
  for (const p of datos.equipo) {
    const q = gente[p.id]; if (!q) continue; Object.assign(q, { p, fase: q.x * 1.7 });
    const toque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 1.5), invisible); toque.position.set(q.x, 0.95, q.z + 0.25); toque.userData = { tipo: 'persona', id: p.id }; s.add(toque); tocables.push(toque);
    q.aro = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.73, 56), new THREE.MeshBasicMaterial({ color: 0x006e86, transparent: true, opacity: 0, depthWrite: false })); q.aro.rotation.x = -Math.PI / 2; q.aro.position.set(q.x, 0.045, q.z + 0.1); s.add(q.aro);
    // El cian solo aparece donde hay trabajo pendiente de verdad.
    q.halo = plano(q.pie ? 1.9 : 0.8, q.pie ? 1.9 : 0.5, new THREE.MeshBasicMaterial({ map: brillo, transparent: true, depthWrite: false, toneMapped: false }), q.x, q.pie ? 0.05 : 0.803, q.z + (q.pie ? 0 : 0.62)); s.add(q.halo);
    if (pantallas[p.id]) { q.punto = new THREE.Mesh(new THREE.CircleGeometry(0.026, 24), new THREE.MeshBasicMaterial({ color: CIAN, toneMapped: false })); q.punto.position.copy(pantallas[p.id].centro).add(new THREE.Vector3(0, 0.012, 0.045)); }
  }
  const { sitio, toques, pon } = carpetas(s, datos); tocables.push(...toques);
  const caen = quieto ? null : petalos(s);

  let elegido = null, viaje = null, sucio = true; const tareas = datos.tareas;
  const dir = new THREE.Vector3(-0.13, 1.02, 1).normalize(), bajo = new THREE.Vector3(-0.28, 0.46, 1).normalize();
  const esquinas = []; for (const x of [-14.6, 14.6]) for (const [y, z] of [[-0.2, 8.9], [0, -7.6], [2.9, -7.5]]) esquinas.push(new THREE.Vector3(x, y, z));
  const encuadre = () => { // la oficina completa cabe siempre, sea cual sea la ventana
    const c = cam.clone(), t0 = new THREE.Vector3(), v = new THREE.Vector3(), der = new THREE.Vector3(), arr = new THREE.Vector3(); let d = 40;
    for (let i = 0; i < 14; i++) {
      c.position.copy(dir).multiplyScalar(d).add(t0); c.lookAt(t0); c.updateMatrixWorld(); let a = 9, b = -9, e = 9, f = -9;
      for (const q of esquinas) { v.copy(q).project(c); a = Math.min(a, v.x); b = Math.max(b, v.x); e = Math.min(e, v.y); f = Math.max(f, v.y); }
      const alto = Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * d; der.setFromMatrixColumn(c.matrixWorld, 0); arr.setFromMatrixColumn(c.matrixWorld, 1);
      t0.addScaledVector(der, ((a + b) / 2) * alto * c.aspect).addScaledVector(arr, ((e + f) / 2) * alto); d *= Math.max((b - a) / 2 / 0.97, (f - e) / 2 / 0.86);
    }
    return { p: dir.clone().multiplyScalar(d).add(t0), t: t0 };
  };
  const planta = (e) => { cam.position.copy(e.p); ctl.target.copy(e.t); ctl.update(); sucio = true; };
  const ir = (d) => { if (quieto) planta(d); else viaje = { de: cam.position.clone(), dt: ctl.target.clone(), a: d, t: 0 }; };
  const cerca = (x, y, z, d, rumbo = dir) => ({ p: rumbo.clone().multiplyScalar(d).add(new THREE.Vector3(x, y, z)), t: new THREE.Vector3(x, y, z) });
  const medir = () => { const { clientWidth: w, clientHeight: h } = lienzo; if (!w || !h) return; const antes = cam.aspect; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!elegido && Math.abs(antes - cam.aspect) > 0.01) planta(encuadre()); r.render(s, cam); sucio = true; };
  new ResizeObserver(medir).observe(lienzo); medir(); planta(encuadre());
  let toco = -9; ctl.addEventListener('change', () => { sucio = true; }); ctl.addEventListener('start', () => { viaje = null; toco = t; });

  const rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(); let abajo = null;
  const golpe = (e) => { const b = lienzo.getBoundingClientRect(); v2.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); rayo.setFromCamera(v2, cam); const h = rayo.intersectObjects(tocables); return (h.find((x) => x.object.userData.tipo !== 'sala') || h[0])?.object.userData; };
  lienzo.addEventListener('pointerdown', (e) => { abajo = [e.clientX, e.clientY]; });
  lienzo.addEventListener('pointerup', (e) => { if (abajo && Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) < 6) { const u = golpe(e); if (u) alElegir(u); } abajo = null; });
  lienzo.addEventListener('pointermove', (e) => { toco = t; if (e.pointerType === 'mouse' && !e.buttons) { const u = golpe(e); lienzo.style.cursor = u ? 'pointer' : 'grab'; alPasar?.(u && u.tipo !== 'sala' ? u : null); } });
  lienzo.addEventListener('pointerleave', () => alPasar?.(null));

  const GESTO = { // solo con trabajo real
    escribe: (q, t) => { q.brazos.forEach((b, i) => { b.codo.rotation.x = -1.05 + Math.sin(t * 7 + i * 2.1) * 0.09; }); q.cabeza.rotation.x = 0.2; },
    busca: (q, t) => { q.brazos[1].h.rotation.y = Math.sin(t * 1.4) * 0.35; q.cabeza.rotation.set(0.16, Math.sin(t * 0.9) * 0.4, 0); },
    revisa: (q, t) => { q.tronco.rotation.x = 0.1 + Math.sin(t * 0.8) * 0.04; q.cabeza.rotation.set(0.24, Math.sin(t * 0.6) * 0.22, 0); },
    calcula: (q, t) => { q.brazos[1].codo.rotation.x = -1.05 + Math.max(0, Math.sin(t * 5)) * 0.2; q.cabeza.rotation.x = 0.14 + Math.sin(t * 0.7) * 0.08; },
    sella: (q, t) => { const k = Math.max(0, Math.sin(t * 1.6)); q.brazos[0].h.rotation.x = -0.55 - k * 0.6; q.cabeza.rotation.x = 0.2; },
    dirige: (q, t) => { q.brazos[1].h.rotation.x = -1 + Math.sin(t * 1.3) * 0.25; q.g.rotation.y = Math.sin(t * 0.45) * 0.35; },
    lee: (q, t) => { q.cabeza.rotation.set(0.3, Math.sin(t * 0.7) * 0.18, 0); },
    mide: (q, t) => GESTO.calcula(q, t), cuenta: (q, t) => GESTO.calcula(q, t), envia: (q, t) => GESTO.escribe(q, t), dibuja: (q, t) => GESTO.dirige(q, t), presenta: (q, t) => GESTO.dirige(q, t),
    habla: (q, t) => { q.cabeza.rotation.set(0.05 + Math.sin(t * 2.2) * 0.07, Math.sin(t * 0.8) * 0.2, 0); q.brazos[1].h.rotation.x = -0.8 + Math.sin(t * 1.7) * 0.2; },
  };
  const vivos = Object.entries(gente).filter(([, q]) => q.p);
  for (const [id, q] of vivos) {
    const on = !!tareas[id]?.activo; q.on = on; q.halo.visible = on; if (on && q.punto) s.add(q.punto); if (pantallas[id]) pantallas[id].m.color.set(on ? CIAN : 0x20343a);
    if (on) GESTO[q.p.accion]?.(q, q.fase); else { q.cabeza.rotation.set(0.08, 0.25, 0); if (!q.pie) q.brazos.forEach((b) => { b.h.rotation.x = -0.42; b.codo.rotation.x = -1.12; }); }
  }
  const reloj = new THREE.Clock(); let t = 0, vivo = true, ultimo = 0; const escuchas = new Set();
  const cuadro = () => {
    if (!vivo) return; requestAnimationFrame(cuadro); if (document.hidden && !sucio) return;
    const dt = Math.min(reloj.getDelta(), 0.05); t += dt;
    if (viaje) { viaje.t = Math.min(1, viaje.t + dt / 0.9); const k = 1 - (1 - viaje.t) ** 3; cam.position.lerpVectors(viaje.de, viaje.a.p, k); ctl.target.lerpVectors(viaje.dt, viaje.a.t, k); if (viaje.t === 1) viaje = null; sucio = true; }
    ctl.update();
    if (!quieto && t - ultimo > (viaje || t - toco < 2 ? 0 : 0.03)) { // en reposo va a media marcha para no gastar batería
      ultimo = t; caen(t);
      for (const [, q] of vivos) { if (q.on) GESTO[q.p.accion]?.(q, t + q.fase); else q.cabeza.rotation.set(0.08, 0.25 + Math.sin(t * 0.35 + q.fase) * 0.2, 0); q.tronco.scale.y = 1 + Math.sin(t * 1.5 + q.fase) * 0.006; }
      sucio = true;
    }
    for (const [id, c] of Object.entries(sitio)) { const m = elegido?.tipo === 'lead' && elegido.id === id ? 0.3 : 0; if (Math.abs(m - c.alza) > 0.002) { c.alza = quieto ? m : c.alza + (m - c.alza) * Math.min(1, dt * 9); pon(c); sucio = true; } }
    if (elegido?.tipo === 'persona' && gente[elegido.id]) { const q = gente[elegido.id]; q.cabeza.rotation.set(-0.16, THREE.MathUtils.clamp(Math.atan2(cam.position.x - q.x, cam.position.z - q.z) - q.g.rotation.y, -0.8, 0.8), 0); }
    if (sucio) { r.render(s, cam); sucio = false; escuchas.forEach((f) => f()); }
  }; cuadro();
  const pr = new THREE.Vector3(), proyecta = (x, y, z) => { pr.set(x, y, z).project(cam); const w = lienzo.clientWidth, h = lienzo.clientHeight; return { x: (pr.x * 0.5 + 0.5) * w, y: (-pr.y * 0.5 + 0.5) * h, ve: pr.z < 1 && Math.abs(pr.x) < 1.02 && Math.abs(pr.y) < 1.02 }; };
  return {
    alDibujar: (f) => { escuchas.add(f); sucio = true; },
    puntoPersona: (id) => { const q = gente[id]; return q && proyecta(q.x, q.pie ? 2.02 : 1.72, q.z); },
    puntoSala: (id) => { const [x, z] = SALA[id]; return proyecta(x, z < 0 ? 3.15 : 0.3, z < 0 ? -7.55 : 8.0); },
    puntoLead: (id) => { const c = sitio[id]; return c && proyecta(c.x, 0.5 + c.alza, c.z); },
    general: () => { elegido = null; vivos.forEach(([, q]) => { q.aro.material.opacity = 0; }); ir(encuadre()); },
    elegir: (u) => {
      elegido = u; const ancho = cam.aspect > 1; vivos.forEach(([id, q]) => { q.aro.material.opacity = u.tipo === 'persona' && u.id === id ? 0.9 : 0; });
      if (u.tipo === 'persona' && gente[u.id]) { const q = gente[u.id]; ir(cerca(q.x, q.pie ? 1.15 : 1.0, q.z, ancho ? 8 : 9, bajo)); }
      else if (u.tipo === 'sala') { const [x, z] = SALA[u.id]; ir(cerca(x, 0.9, z, ancho ? 18 : 27)); }
      else if (u.tipo === 'lead' && sitio[u.id]) { const c = sitio[u.id]; ir(cerca(c.x, 0.5, c.z, ancho ? 11 : 15)); }
      sucio = true;
    },
    cierra: () => { vivo = false; r.dispose(); }, info: () => r.info.render,
  };
}
