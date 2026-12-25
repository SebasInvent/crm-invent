// La maqueta: papel, madera y fieltro a la luz de la mañana. Solo se mueve quien tiene trabajo real.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { amoblar } from './muebles.js?v=6928823e9a';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const C = { papel: 0xf4f1ea, piso: 0xe6dfd1, madera: 0xc9a77c, maderaO: 0x9b7650, muro: 0xfbf9f4, tinta: 0x24262b, cian: 0x00d4ff, gris: 0xb9b2a5, planta: 0x6f7f4f };
const SALA = { // x, z del centro, ancho
  radar: [-10.2, -4.4, 6.4], analisis: [-4.1, -4.4, 5.2], narrativa: [2.1, -4.4, 6.6], direccion: [9.1, -4.4, 6.8],
  contacto: [8.3, 4.4, 8.4], cierre: [-0.7, 4.4, 9], mercadeo: [-9.4, 4.4, 8],
};
const ASPECTO = {
  tobias: { x: -11.8, z: -4.9, ropa: 0xc0603a, piel: 0xd9a27c, pelo: 0x3a2a20, corte: 'rizado', bajo: 0x4a4e57 },
  irene: { x: -8.7, z: -4.9, ropa: 0x33507a, piel: 0xf0c9a8, pelo: 0xb7b2aa, corte: 'melena', gafas: true, bajo: 0x2c2e34 },
  bruno: { x: -4.1, z: -4.9, ropa: 0x6d7442, piel: 0x8d5a3b, pelo: 0x1d1a19, corte: 'corto', barba: true, bajo: 0x3b3a38 },
  lucia: { x: 0.6, z: -4.9, ropa: 0xd9a441, piel: 0xe3b18e, pelo: 0x6b2f1f, corte: 'mono', bajo: 0x5b4636 },
  olga: { x: 3.7, z: -4.9, ropa: 0x6a4461, piel: 0xc98f6b, pelo: 0x2a2224, corte: 'melena', panuelo: 0xe9dcc3, bajo: 0x2c2e34 },
  renata: { x: 7.4, z: -3.9, ropa: 0x23262d, piel: 0xb97a55, pelo: 0x171416, corte: 'largo', panuelo: 0xc0603a, bajo: 0x23262d, pie: true },
  sebastian: { x: 10.4, z: -4.9, ropa: 0xf2efe8, piel: 0xdba882, pelo: 0x2a1f1a, corte: 'corto', bajo: 0x24262b },
  matias: { x: 5.9, z: 4.1, ropa: 0x3f7d78, piel: 0xe8bd9b, pelo: 0x8a5a2c, corte: 'gorra', bajo: 0x4a4e57 },
  paloma: { x: 10.4, z: 4.1, ropa: 0xcf7f73, piel: 0x7b4b32, pelo: 0x1b1516, corte: 'rizado', diadema: true, bajo: 0x5b4636 },
  julian: { x: -3.6, z: 4.4, ropa: 0x8b6f4e, piel: 0xe5b793, pelo: 0x4a3324, corte: 'corto', gafas: true, bajo: 0x33507a, pie: true },
  adela: { x: -0.7, z: 4.1, ropa: 0x7c8fa8, piel: 0xf1cdb0, pelo: 0xc88b3f, corte: 'mono', bajo: 0x2c2e34 },
  ramiro: { x: 2.2, z: 4.1, ropa: 0x4d3a2f, piel: 0xa86e4b, pelo: 0x8c8880, corte: 'calvo', barba: true, bajo: 0x3b3a38 },
  noa: { x: -11.4, z: 4.4, ropa: 0xe07b4c, piel: 0xd39a74, pelo: 0x30404f, corte: 'melena', bajo: 0x6d7442, pie: true },
  felix: { x: -7.7, z: 4.1, ropa: 0x9a9d8f, piel: 0xf0c7a6, pelo: 0xa5482a, corte: 'corto', gafas: true, bajo: 0x24262b },
};
const PARADA = { senal: [-11.5, -0.75], verificado: [-8.6, -0.75], calificado: [-4.1, -0.75], mensaje: [1.2, -0.75], aprobado: [8.2, -0.75], contactado: [9.6, 0.75], reunion: [5.8, 0.75], propuesta: [0.4, 0.75], cliente: [-4.6, 0.75] };

const mat = (c, r = 0.92) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 });
const malla = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const caja = (w, h, d, c, x, y, z, r = 0.04) => malla(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat(c), x, y, z);
const cil = (a, b, h, c, x, y, z, s = 20) => malla(new THREE.CylinderGeometry(a, b, h, s), mat(c), x, y, z);
const bola = (r, c, x, y, z) => malla(new THREE.SphereGeometry(r, 24, 18), mat(c), x, y, z);

function pelo(a) {
  const g = new THREE.Group(), c = a.pelo, casco = (r, fi) => malla(new THREE.SphereGeometry(r, 24, 16, 0, Math.PI * 2, 0, fi), mat(c, 1), 0, 0.02, -0.02);
  if (a.corte === 'calvo') { const aro = malla(new THREE.TorusGeometry(0.165, 0.035, 8, 20, Math.PI), mat(c), 0, 0, -0.03); aro.rotation.set(Math.PI / 2, 0, Math.PI); g.add(aro); return g; }
  const base = casco(0.202, a.corte === 'corto' ? 1.5 : 1.62); base.rotation.x = -0.62; g.add(base);
  if (a.corte === 'melena') g.add(caja(0.4, 0.3, 0.2, c, 0, -0.06, -0.11, 0.09));
  if (a.corte === 'largo') g.add(caja(0.34, 0.5, 0.15, c, 0, -0.18, -0.13, 0.07));
  if (a.corte === 'mono') g.add(bola(0.1, c, 0, 0.21, -0.1));
  if (a.corte === 'rizado') for (let i = 0; i < 13; i++) { const t = i * 2.4, y = 0.2 - (i / 13) * 0.19, r = Math.sqrt(Math.max(0, 0.045 - (y - 0.03) ** 2)); const pz = Math.sin(t) * r * 0.75 - 0.075; if (pz < 0.02 || y > 0.13) g.add(bola(0.075, c, Math.cos(t) * r, y, pz)); }
  if (a.corte === 'gorra') { const v = caja(0.26, 0.03, 0.17, a.ropa, 0, 0.115, 0.19, 0.014); g.children[0].material = mat(a.ropa); g.add(v); }
  return g;
}

function persona(a) {
  const g = new THREE.Group(), sentada = !a.pie, base = sentada ? 0.5 : 0.8;
  for (const s of [-1, 1]) {
    if (sentada) { g.add(caja(0.15, 0.15, 0.44, a.bajo, s * 0.1, 0.5, 0.17, 0.07), cil(0.065, 0.06, 0.46, a.bajo, s * 0.1, 0.25, 0.36)); }
    else g.add(cil(0.085, 0.065, 0.78, a.bajo, s * 0.1, 0.42, 0));
    g.add(caja(0.12, 0.08, 0.24, 0x2b2623, s * 0.1, 0.04, sentada ? 0.41 : 0.05, 0.035));
  }
  const tronco = new THREE.Group(); tronco.position.y = base;
  tronco.add(malla(new THREE.CapsuleGeometry(0.185, 0.3, 6, 18), mat(a.ropa), 0, 0.27, 0)); tronco.children[0].scale.z = 0.78;
  if (a.panuelo) { const p = malla(new THREE.TorusGeometry(0.1, 0.045, 10, 20), mat(a.panuelo), 0, 0.55, 0.01); p.rotation.x = Math.PI / 2; tronco.add(p); }
  tronco.add(cil(0.06, 0.065, 0.12, a.piel, 0, 0.58, 0));
  const cabeza = new THREE.Group(); cabeza.position.y = 0.8; cabeza.scale.setScalar(1.16);
  const craneo = bola(0.185, a.piel, 0, 0, 0); craneo.scale.set(0.94, 1.08, 0.96); cabeza.add(craneo, pelo(a), bola(0.028, a.piel, 0, -0.02, 0.18));
  { const boca = malla(new THREE.TorusGeometry(0.036, 0.006, 6, 14, Math.PI), mat(0x7a3b2c), 0, -0.075, 0.162); boca.rotation.z = Math.PI; if (!a.barba) cabeza.add(boca); }
  for (const s of [-1, 1]) { cabeza.add(bola(0.017, 0x1d1b1a, s * 0.064, 0.015, 0.168)); if (a.gafas) cabeza.add(malla(new THREE.TorusGeometry(0.05, 0.006, 8, 24), mat(0x3a332d), s * 0.066, 0.015, 0.182)); }
  if (a.barba) { const b = malla(new THREE.SphereGeometry(0.15, 20, 12, 0, Math.PI * 2, 1.75, 1.2), mat(a.pelo, 1), 0, 0.0, 0.055); cabeza.add(b); }
  if (a.diadema) { const d = malla(new THREE.TorusGeometry(0.215, 0.016, 8, 24, Math.PI), mat(C.tinta), 0, 0.02, 0); cabeza.add(d, caja(0.05, 0.11, 0.09, C.tinta, 0.21, 0, 0, 0.02), caja(0.05, 0.11, 0.09, C.tinta, -0.21, 0, 0, 0.02)); }
  tronco.add(cabeza);
  const brazos = [-1, 1].map((s) => {
    const h = new THREE.Group(); h.position.set(s * 0.21, 0.42, 0);
    const alto = malla(new THREE.CapsuleGeometry(0.053, 0.19, 4, 12), mat(a.ropa), 0, -0.13, 0);
    const codo = new THREE.Group(); codo.position.y = -0.27; codo.add(malla(new THREE.CapsuleGeometry(0.046, 0.17, 4, 12), mat(a.ropa), 0, -0.1, 0), bola(0.055, a.piel, 0, -0.24, 0));
    h.add(alto, codo); h.rotation.set(-0.55, 0, s * 0.1); codo.rotation.x = -1.05; tronco.add(h); return { h, codo };
  });
  g.add(tronco); g.userData = { tronco, cabeza, brazos }; return g;
}

function escritorio(x, z, extra = 'pantalla') {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  g.add(caja(1.7, 0.07, 0.78, C.madera, 0, 0.8, 0.72, 0.03));
  for (const s of [-1, 1]) g.add(caja(0.06, 0.77, 0.66, C.maderaO, s * 0.76, 0.39, 0.72, 0.02));
  g.add(caja(0.48, 0.07, 0.46, 0xd8cfbf, 0, 0.42, -0.02, 0.03), caja(0.44, 0.42, 0.06, 0xd8cfbf, 0, 0.72, -0.25, 0.03), cil(0.03, 0.03, 0.38, C.gris, 0, 0.21, 0), cil(0.22, 0.24, 0.04, C.gris, 0, 0.02, 0));
  const pone = {
    pantalla: () => { g.add(caja(0.62, 0.02, 0.42, 0xd6d0c4, 0, 0.845, 0.62, 0.01)); const t = caja(0.62, 0.4, 0.025, 0xb4b1a9, 0, 1.05, 0.86, 0.02); const sello = malla(new THREE.CircleGeometry(0.035, 20), mat(C.tinta), 0, 0, 0.014); t.add(sello); t.rotation.x = 0.24; const l = malla(new THREE.PlaneGeometry(0.55, 0.33), new THREE.MeshStandardMaterial({ color: 0x9fb4b8, emissive: C.cian, emissiveIntensity: 0, roughness: 0.6 }), 0, 1.05, 0.845); l.rotation.set(0.24, Math.PI, 0, 'YXZ'); l.rotation.x = -0.24; g.add(t, l); g.userData.luz = l; },
    lupa: () => { pone.pantalla(); g.add(caja(0.26, 0.03, 0.34, 0xffffff, 0.58, 0.85, 0.68, 0.01)); const a = malla(new THREE.TorusGeometry(0.08, 0.014, 8, 24), mat(C.maderaO), 0.58, 0.9, 0.62); a.rotation.x = Math.PI / 2; g.add(a); },
    papeles: () => { for (let i = 0; i < 4; i++) { const p = caja(0.24, 0.012, 0.32, 0xffffff, -0.45 + i * 0.3, 0.845 + i * 0.003, 0.7, 0.005); p.rotation.y = (i % 2 ? 1 : -1) * 0.12; g.add(p); } g.add(cil(0.045, 0.04, 0.12, 0xc0603a, 0.66, 0.89, 0.9)); },
    sello: () => { pone.papeles(); g.add(cil(0.05, 0.075, 0.1, C.maderaO, -0.62, 0.89, 0.78), bola(0.045, C.maderaO, -0.62, 0.97, 0.78)); },
    cartas: () => { for (let i = 0; i < 5; i++) g.add(caja(0.3, 0.03, 0.2, 0xffffff, 0.5, 0.85 + i * 0.032, 0.7, 0.008)); pone.pantalla(); },
    monedas: () => { [5, 3, 7].forEach((n, k) => { for (let i = 0; i < n; i++) g.add(cil(0.06, 0.06, 0.022, 0xd9a441, 0.35 + k * 0.15, 0.846 + i * 0.024, 0.7)); }); g.add(caja(0.34, 0.02, 0.44, 0xffffff, -0.2, 0.845, 0.66, 0.008)); },
  }; pone[extra]();
  const foco = malla(new THREE.CylinderGeometry(0.045, 0.105, 0.11, 20), new THREE.MeshStandardMaterial({ color: 0xd8d2c6, emissive: C.cian, emissiveIntensity: 0, roughness: 0.6 }), -0.7, 1.16, 0.94); g.add(cil(0.075, 0.08, 0.025, C.tinta, -0.7, 0.85, 0.94), cil(0.01, 0.01, 0.3, C.tinta, -0.7, 0.99, 0.94, 8), foco); g.userData.foco = foco; return g;
}
const planta = (x, z, e = 1) => { const g = new THREE.Group(); g.add(cil(0.2, 0.15, 0.34, 0xc0603a, 0, 0.17, 0)); for (let i = 0; i < 9; i++) { const h = malla(new THREE.SphereGeometry(0.17, 12, 8), mat(i % 2 ? C.planta : 0x86955f), Math.cos(i * 2.4) * 0.15, 0.55 + (i % 4) * 0.13, Math.sin(i * 2.4) * 0.15); h.scale.set(0.6, 1.25, 0.6); h.rotation.z = Math.cos(i * 2.4) * -0.6; g.add(h); } g.position.set(x, 0, z); g.scale.setScalar(e); return g; };
const tablero = (x, z, w, fichas) => { const g = new THREE.Group(); g.add(caja(w, 1.15, 0.06, 0xffffff, 0, 1.35, 0, 0.02), caja(0.05, 1.4, 0.05, C.maderaO, -w / 2 + 0.1, 0.7, -0.04), caja(0.05, 1.4, 0.05, C.maderaO, w / 2 - 0.1, 0.7, -0.04)); const col = [0xd9a441, 0xc0603a, 0x33507a, 0x6d7442, 0x6a4461]; for (let i = 0; i < fichas; i++) g.add(caja(0.2, 0.15, 0.02, col[i % 5], -w / 2 + 0.28 + (i % 5) * ((w - 0.56) / 4), 1.7 - Math.floor(i / 5) * 0.28, 0.045, 0.008)); g.position.set(x, 0, z); return g; };

export function montar(lienzo, datos, { alElegir, alPasar, quieto = false }) {
  const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.02;
  const s = new THREE.Scene(); s.background = new THREE.Color(C.papel); s.fog = new THREE.Fog(C.papel, 90, 170);
  const cam = new THREE.PerspectiveCamera(26, 1, 0.5, 140), ctl = new OrbitControls(cam, lienzo);
  Object.assign(ctl, { enableDamping: !quieto, dampingFactor: 0.08, minDistance: 8, maxDistance: 110, minPolarAngle: 0.35, maxPolarAngle: 1.2, enablePan: true, zoomSpeed: 0.7 });
  s.add(new THREE.HemisphereLight(0xffffff, 0xd8c9ae, 1.55));
  const sol = new THREE.DirectionalLight(0xfff0d8, 2.5); sol.position.set(-13, 19, 11); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.radius = 5; sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03;
  Object.assign(sol.shadow.camera, { left: -20, right: 20, top: 16, bottom: -16, near: 1, far: 60 }); s.add(sol);

  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: 0.13 })); suelo.rotation.x = -Math.PI / 2; suelo.position.y = -0.5; suelo.receiveShadow = true; s.add(suelo);
  s.add(caja(28.2, 0.42, 16, C.muro, 0, -0.27, 0, 0.12), caja(27.6, 0.06, 15.4, C.piso, 0, -0.04, 0, 0.03));
  const tocables = [], pisos = {};
  for (const [id, [x, z, w]] of Object.entries(SALA)) {
    const p = caja(w - 0.24, 0.03, 5.6, { radar: 0xefe4d2, analisis: 0xe9e6d6, narrativa: 0xf1e6cf, direccion: 0xe5ddd4, contacto: 0xe3e7df, cierre: 0xeadfce, mercadeo: 0xf0dfd2 }[id], x, 0.0, z, 0.012); p.userData = { tipo: 'sala', id }; s.add(p); tocables.push(p); pisos[id] = p;
    if (z < 0) s.add(caja(w - 0.1, 1.25, 0.14, C.muro, x, 0.62, -7.35, 0.03)); else s.add(caja(w - 0.1, 0.32, 0.14, C.muro, x, 0.16, 7.35, 0.03));
  }
  for (const x of [-7.05, -1.35, 5.55]) s.add(caja(0.12, 0.95, 4.6, C.muro, x, 0.47, -5.05, 0.03));
  for (const x of [-5.3, 3.95]) s.add(caja(0.12, 0.6, 4.4, C.muro, x, 0.3, 5.1, 0.03));
  s.add(caja(0.14, 1.25, 5.9, C.muro, -13.55, 0.62, -4.5, 0.03));

  // La cinta: el orden de la venta, dibujado en el piso.
  const pts = [[-13, -0.75], [11.8, -0.75], [12.7, -0.4], [12.7, 0.4], [11.8, 0.75], [-6, 0.75]].map(([x, z]) => new THREE.Vector3(x, 0.02, z));
  const via = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) via.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  for (let i = 0; i < pts.length - 1; i++) { const d = pts[i].distanceTo(pts[i + 1]), m = caja(d + 0.16, 0.02, 0.2, C.tinta, (pts[i].x + pts[i + 1].x) / 2, 0.018, (pts[i].z + pts[i + 1].z) / 2, 0.008); m.rotation.y = -Math.atan2(pts[i + 1].z - pts[i].z, pts[i + 1].x - pts[i].x); m.castShadow = false; s.add(m); }
  for (const [x, z] of Object.values(PARADA)) { const a = cil(0.24, 0.24, 0.024, C.muro, x, 0.03, z, 32); a.castShadow = false; s.add(a, cil(0.13, 0.13, 0.03, C.tinta, x, 0.034, z, 32)); }

  const muebles = { tobias: 'lupa', irene: 'lupa', bruno: 'pantalla', lucia: 'papeles', olga: 'sello', sebastian: 'papeles', matias: 'cartas', paloma: 'pantalla', adela: 'papeles', ramiro: 'monedas', felix: 'pantalla' };
  const gente = {};
  for (const p of datos.equipo) {
    const a = ASPECTO[p.id]; if (!a) continue;
    const g = persona(a); g.position.set(a.x, 0.015, a.z); s.add(g);
    let e = null; if (muebles[p.id]) { e = escritorio(a.x, a.z, muebles[p.id]); s.add(e); }
    const toque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 1.5), new THREE.MeshBasicMaterial({ visible: false })); toque.position.set(a.x, 0.9, a.z + 0.25); toque.userData = { tipo: 'persona', id: p.id }; s.add(toque); tocables.push(toque);
    const aro = malla(new THREE.RingGeometry(0.62, 0.7, 48), new THREE.MeshBasicMaterial({ color: 0x006e86, transparent: true, opacity: 0 }), a.x, 0.035, a.z + 0.1); aro.rotation.x = -Math.PI / 2; aro.castShadow = false; s.add(aro);
    gente[p.id] = { ...g.userData, g, a, e, aro, p, fase: a.x * 1.7 };
  }
  s.add(tablero(-10.2, -7.1, 3.6, 10), tablero(-4.1, -7.1, 2.8, 8), tablero(2.1, -7.1, 3, 5), tablero(8.6, -7.1, 3.4, 9));
  s.add(caja(2.3, 0.08, 1.1, C.madera, 7.4, 0.86, -2.9, 0.04), cil(0.09, 0.2, 0.84, C.maderaO, 7.4, 0.43, -2.9));
  const cab = tablero(-3.6, 5.6, 1.9, 6); cab.rotation.y = Math.PI; cab.scale.y = 0.8; s.add(cab);
  s.add(caja(1.2, 0.9, 0.5, C.maderaO, -11.4, 0.45, 5.4, 0.04), caja(0.5, 0.36, 0.3, C.tinta, -11.4, 1.08, 5.4, 0.05), cil(0.09, 0.09, 0.14, 0x55585f, -11.4, 1.1, 5.2));
  s.add(caja(2, 0.38, 0.8, 0x7c8fa8, 8.2, 0.25, 6.6, 0.12), caja(2, 0.5, 0.2, 0x7c8fa8, 8.2, 0.55, 6.95, 0.09), planta(12.4, 6.6), planta(12.7, -6.6, 1.2), planta(-13, -2.2, 0.9), planta(4.6, -6.8, 0.9), planta(-5.9, 6.7, 0.85), planta(-13, 6.7, 1.1), planta(3.3, 6.7, 0.8));

  amoblar({ THREE, s, C, caja, cil, bola, malla, mat, planta });

  // Cada carpeta es un lead real, parada en su etapa.
  const col = { 'Estados Unidos': 0x33507a, Colombia: 0xd9a441, Perú: 0xc0603a, Chile: 0x6a4461 }, carpetas = {}, cuenta = {};
  for (const l of datos.leads) {
    const n = (cuenta[l.etapa] = (cuenta[l.etapa] ?? -1) + 1), [px, pz] = PARADA[l.etapa], fila = n % 6, prof = Math.floor(n / 6);
    const g = new THREE.Group(); g.add(caja(0.3, 0.4, 0.07, col[l.pais] ?? C.gris, 0, 0.24, 0, 0.02), caja(0.25, 0.33, 0.02, 0xffffff, 0, 0.27, 0.043, 0.006));
    g.position.set(px + (fila - Math.min(datos.porEtapa[l.etapa] - 1, 5) / 2) * 0.42, 0.03, pz + (pz < 0 ? 0.42 + prof * 0.34 : -0.42 - prof * 0.34)); g.rotation.y = 0.16; s.add(g);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.3), new THREE.MeshBasicMaterial({ visible: false })); t.position.copy(g.position).setY(0.28); t.userData = { tipo: 'lead', id: l.id }; s.add(t); tocables.push(t); carpetas[l.id] = g;
  }

  let elegido = null, viaje = null, tareas = datos.tareas, sucio = true;
  const dir = new THREE.Vector3(-0.2, 1.02, 1).normalize(), bajo = new THREE.Vector3(-0.3, 0.52, 1).normalize();
  const esquinas = []; for (const x of [-14.1, 14.1]) { for (const [y, z] of [[0, 8], [0, -8], [2, -7.3]]) esquinas.push(new THREE.Vector3(x, y, z)); }
  const encuadre = () => { // la oficina completa cabe siempre, sea cual sea la ventana
    const c = cam.clone(), t0 = new THREE.Vector3(), v = new THREE.Vector3(), der = new THREE.Vector3(), arr = new THREE.Vector3(); let d = 40;
    for (let i = 0; i < 14; i++) {
      c.position.copy(dir).multiplyScalar(d).add(t0); c.lookAt(t0); c.updateMatrixWorld(); let a = 9, b = -9, e = 9, f = -9;
      for (const q of esquinas) { v.copy(q).project(c); a = Math.min(a, v.x); b = Math.max(b, v.x); e = Math.min(e, v.y); f = Math.max(f, v.y); }
      const alto = Math.tan(THREE.MathUtils.degToRad(c.fov / 2)) * d; der.setFromMatrixColumn(c.matrixWorld, 0); arr.setFromMatrixColumn(c.matrixWorld, 1);
      t0.addScaledVector(der, ((a + b) / 2) * alto * c.aspect).addScaledVector(arr, ((e + f) / 2 + 0.03) * alto); d *= Math.max((b - a) / 2 / 0.95, (f - e) / 2 / 0.84);
    }
    return { p: dir.clone().multiplyScalar(d).add(t0), t: t0 };
  };
  const ir = (d) => { if (quieto) { cam.position.copy(d.p); ctl.target.copy(d.t); ctl.update(); sucio = true; } else viaje = { de: cam.position.clone(), dt: ctl.target.clone(), a: d, t: 0 }; };
  const cerca = (x, z, d) => ({ p: dir.clone().multiplyScalar(d).add(new THREE.Vector3(x, 0.7, z)), t: new THREE.Vector3(x, 0.7, z) });
  const medir = () => { const { clientWidth: w, clientHeight: h } = lienzo; if (!w || !h) return; const antes = cam.aspect; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!elegido && Math.abs(antes - cam.aspect) > 0.01) { const e = encuadre(); cam.position.copy(e.p); ctl.target.copy(e.t); ctl.update(); } r.render(s, cam); sucio = true; };
  new ResizeObserver(medir).observe(lienzo); medir(); { const e = encuadre(); cam.position.copy(e.p); ctl.target.copy(e.t); ctl.update(); }
  ctl.addEventListener('change', () => { sucio = true; }); ctl.addEventListener('start', () => { viaje = null; });

  const rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(); let abajo = null;
  const golpe = (e) => { const b = lienzo.getBoundingClientRect(); v2.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); rayo.setFromCamera(v2, cam); const h = rayo.intersectObjects(tocables); return (h.find((x) => x.object.userData.tipo !== 'sala') || h[0])?.object.userData; };
  lienzo.addEventListener('pointerdown', (e) => { abajo = [e.clientX, e.clientY]; });
  lienzo.addEventListener('pointerup', (e) => { if (abajo && Math.hypot(e.clientX - abajo[0], e.clientY - abajo[1]) < 6) { const u = golpe(e); if (u) alElegir(u); } abajo = null; });
  lienzo.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) { const u = golpe(e); lienzo.style.cursor = u ? 'pointer' : 'grab'; alPasar?.(u && u.tipo !== 'sala' ? u : null); } });
  lienzo.addEventListener('pointerleave', () => alPasar?.(null));

  const GESTO = { // solo con trabajo real
    escribe: (q, t) => { q.brazos.forEach((b, i) => { b.codo.rotation.x = -1.05 + Math.sin(t * 7 + i * 2.1) * 0.09; }); q.cabeza.rotation.x = 0.2; },
    busca: (q, t) => { q.brazos[1].h.rotation.y = Math.sin(t * 1.4) * 0.35; q.cabeza.rotation.set(0.16, Math.sin(t * 0.9) * 0.4, 0); },
    revisa: (q, t) => { q.tronco.rotation.x = 0.13 + Math.sin(t * 0.8) * 0.05; q.cabeza.rotation.set(0.24, Math.sin(t * 0.6) * 0.22, 0); },
    calcula: (q, t) => { q.brazos[1].codo.rotation.x = -1.05 + Math.max(0, Math.sin(t * 5)) * 0.2; q.cabeza.rotation.x = 0.14 + Math.sin(t * 0.7) * 0.08; },
    sella: (q, t) => { const k = Math.max(0, Math.sin(t * 1.6)); q.brazos[0].h.rotation.x = -0.55 - k * 0.6; q.cabeza.rotation.x = 0.2; },
    dirige: (q, t) => { q.brazos[1].h.rotation.x = -1 + Math.sin(t * 1.3) * 0.25; q.g.rotation.y = Math.sin(t * 0.45) * 0.4; },
    lee: (q, t) => { q.cabeza.rotation.set(0.3, Math.sin(t * 0.7) * 0.18, 0); },
    mide: (q, t) => GESTO.calcula(q, t), cuenta: (q, t) => GESTO.calcula(q, t), envia: (q, t) => GESTO.escribe(q, t), dibuja: (q, t) => GESTO.dirige(q, t), presenta: (q, t) => GESTO.dirige(q, t),
    habla: (q, t) => { q.cabeza.rotation.set(0.05 + Math.sin(t * 2.2) * 0.07, Math.sin(t * 0.8) * 0.2, 0); q.brazos[1].h.rotation.x = -0.8 + Math.sin(t * 1.7) * 0.2; },
  };
  const pose = () => { for (const [id, q] of Object.entries(gente)) { const on = tareas[id]?.activo; if (q.e) { if (q.e.userData.luz) q.e.userData.luz.material.emissiveIntensity = on ? 0.55 : 0; q.e.userData.foco.material.emissiveIntensity = on ? 0.95 : 0; } if (!on) { q.cabeza.rotation.set(0.1, 0.25, 0); q.brazos.forEach((b) => { b.h.rotation.x = q.a.pie ? 0 : -0.35; b.codo.rotation.x = q.a.pie ? -0.12 : -0.9; }); } else GESTO[q.p.accion]?.(q, q.fase); } sucio = true; }; pose();
  const reloj = new THREE.Clock(); let t = 0, vivo = true; const escuchas = new Set();
  const cuadro = () => {
    if (!vivo) return; requestAnimationFrame(cuadro); if (document.hidden && !sucio) return;
    const dt = Math.min(reloj.getDelta(), 0.05); t += dt;
    if (viaje) { viaje.t = Math.min(1, viaje.t + dt / 0.9); const k = 1 - (1 - viaje.t) ** 3; cam.position.lerpVectors(viaje.de, viaje.a.p, k); ctl.target.lerpVectors(viaje.dt, viaje.a.t, k); if (viaje.t === 1) viaje = null; }
    ctl.update();
    if (!quieto) { for (const [id, q] of Object.entries(gente)) { if (tareas[id]?.activo) GESTO[q.p.accion]?.(q, t + q.fase); else q.cabeza.rotation.set(0.1, 0.25 + Math.sin(t * 0.35 + q.fase) * 0.2, 0); q.tronco.scale.y = 1 + Math.sin(t * 1.5 + q.fase) * 0.006; } sucio = true; }
    if (elegido?.tipo === 'persona' && gente[elegido.id]) { const q = gente[elegido.id]; q.cabeza.rotation.set(-0.3, THREE.MathUtils.clamp(Math.atan2(cam.position.x - q.a.x, cam.position.z - q.a.z) - q.g.rotation.y, -0.8, 0.8), 0); }
    if (sucio) { r.render(s, cam); sucio = false; escuchas.forEach((f) => f()); }
  }; cuadro();
  const pr = new THREE.Vector3(), proyecta = (x, y, z) => { pr.set(x, y, z).project(cam); const w = lienzo.clientWidth, h = lienzo.clientHeight; return { x: (pr.x * 0.5 + 0.5) * w, y: (-pr.y * 0.5 + 0.5) * h, ve: pr.z < 1 && Math.abs(pr.x) < 1.02 && Math.abs(pr.y) < 1.02 }; };
  return {
    alDibujar: (f) => { escuchas.add(f); sucio = true; },
    puntoPersona: (id) => { const a = ASPECTO[id]; return proyecta(a.x, a.pie ? 2.05 : 1.72, a.z); },
    puntoSala: (id) => { const [x, z] = SALA[id]; return proyecta(x, z < 0 ? 2.15 : 0.1, z < 0 ? -7.3 : 7.75); },
    puntoLead: (id) => { const g = carpetas[id]; return g && proyecta(g.position.x, 0.62, g.position.z); },
    general: () => { elegido = null; Object.values(gente).forEach((q) => { q.aro.material.opacity = 0; }); ir(encuadre()); },
    elegir: (u) => { elegido = u; Object.entries(gente).forEach(([id, q]) => { q.aro.material.opacity = u.tipo === 'persona' && u.id === id ? 1 : 0; });
      if (u.tipo === 'persona') { const a = ASPECTO[u.id]; ir({ p: bajo.clone().multiplyScalar(cam.aspect > 1 ? 9.5 : 12).add(new THREE.Vector3(a.x, 1.15, a.z)), t: new THREE.Vector3(a.x, 1.15, a.z) }); } else if (u.tipo === 'sala') { const [x, z] = SALA[u.id]; ir(cerca(x, z, cam.aspect > 1 ? 19 : 27)); } else if (u.tipo === 'lead') { const g = carpetas[u.id]; if (g) ir(cerca(g.position.x, g.position.z, cam.aspect > 1 ? 13 : 18)); } },
    cierra: () => { vivo = false; r.dispose(); }, info: () => r.info.render,
  };
}
