// Lo que hace distinta a cada sala. Recibe los constructores básicos de la escena.
export function amoblar({ THREE, s, C, caja, cil, bola, malla, mat, planta }) {
  const g = (x, z, ry = 0, ...h) => { const o = new THREE.Group(); o.add(...h); o.position.set(x, 0, z); o.rotation.y = ry; s.add(o); return o; };
  const tono = [0xc0603a, 0x33507a, 0xd9a441, 0x6d7442, 0x6a4461, 0xe9dcc3, 0x7c8fa8];
  const alfombra = (x, z, w, d, c) => { const a = caja(w, 0.02, d, c, x, 0.025, z, 0.008); a.castShadow = false; s.add(a, Object.assign(caja(w - 0.24, 0.022, d - 0.24, 0xf4ecdc, x, 0.026, z, 0.008), { castShadow: false }), Object.assign(caja(w - 0.34, 0.024, d - 0.34, c, x, 0.027, z, 0.008), { castShadow: false })); };
  const libros = (n, w, y, z) => { const o = []; let x = -w / 2 + 0.07; for (let i = 0; i < n && x < w / 2 - 0.06; i++) { const a = 0.05 + ((i * 7) % 4) * 0.012, h = 0.24 + ((i * 5) % 4) * 0.025; o.push(caja(a, h, 0.2, tono[(i * 3 + n) % tono.length], x, y + h / 2, z, 0.008)); x += a + 0.012; } return o; };
  const estante = (x, z, w, ry = 0, pisos = 3) => { const p = [caja(0.05, pisos * 0.4 + 0.1, 0.32, C.maderaO, -w / 2, (pisos * 0.4 + 0.1) / 2, 0, 0.01), caja(0.05, pisos * 0.4 + 0.1, 0.32, C.maderaO, w / 2, (pisos * 0.4 + 0.1) / 2, 0, 0.01)]; for (let i = 0; i <= pisos; i++) { p.push(caja(w, 0.04, 0.32, C.madera, 0, 0.08 + i * 0.4, 0, 0.01)); if (i < pisos) p.push(...libros(7 + ((i * 3) % 5), w - 0.06, 0.1 + i * 0.4, 0.02)); } return g(x, z, ry, ...p); };
  const silla = (x, z, ry, c = 0x9b7650) => g(x, z, ry, caja(0.46, 0.06, 0.44, c, 0, 0.44, 0, 0.025), caja(0.44, 0.44, 0.05, c, 0, 0.74, -0.2, 0.025), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => cil(0.02, 0.015, 0.43, C.maderaO, a * 0.18, 0.215, b * 0.17, 8)));
  const archivador = (x, z, ry = 0, c = 0x8f9a94) => g(x, z, ry, caja(0.5, 1.02, 0.48, c, 0, 0.51, 0, 0.03), ...[0, 1, 2].flatMap((i) => [caja(0.44, 0.28, 0.02, 0xa9b3ad, 0, 0.2 + i * 0.32, 0.24, 0.008), caja(0.14, 0.025, 0.03, C.tinta, 0, 0.24 + i * 0.32, 0.26, 0.006)]));
  const lampara = (x, z) => g(x, z, 0, cil(0.17, 0.19, 0.03, C.tinta, 0, 0.015, 0), cil(0.014, 0.014, 1.45, C.tinta, 0, 0.74, 0, 8), cil(0.13, 0.22, 0.26, 0xf0dfb8, 0, 1.55, 0));

  // Radar: archivo de señales y un globo terráqueo.
  alfombra(-10.2, -4.3, 5.4, 2.7, 0xc98f6b); archivador(-7.5, -6.9); archivador(-8.05, -6.9, 0, 0x7c8fa8);
  g(-12.75, -6.6, 0.4, cil(0.16, 0.2, 0.05, C.maderaO, 0, 0.03, 0), cil(0.025, 0.025, 0.7, C.maderaO, 0, 0.38, 0, 8), bola(0.31, 0x7c9fb0, 0, 0.98, 0), ...[[0.17, 1.12, 0.2], [-0.18, 0.95, 0.2], [0.02, 0.84, 0.25]].map(([x, y, z], i) => { const c = bola(0.12, 0x86955f, x, y, z); c.scale.set(1.1, 0.8, 0.45); c.rotation.y = i - 0.6; return c; }), (() => { const a = malla(new THREE.TorusGeometry(0.36, 0.014, 8, 40), mat(C.maderaO), 0, 0.98, 0); a.rotation.z = 0.4; return a; })());
  // Análisis: una balanza y estante.
  alfombra(-4.1, -4.3, 3.6, 2.7, 0x97a06a); estante(-6.2, -6.95, 1.1);
  g(-2.1, -6.6, 0.2, caja(0.72, 0.7, 0.5, C.madera, 0, 0.35, 0, 0.03), cil(0.13, 0.15, 0.04, 0xb58a3c, 0, 0.72, 0), cil(0.018, 0.018, 0.56, 0xb58a3c, 0, 1, 0, 8), (() => { const b = caja(0.62, 0.025, 0.03, 0xb58a3c, 0, 1.27, 0, 0.01); b.rotation.z = 0.13; return b; })(), cil(0.13, 0.08, 0.05, 0xb58a3c, -0.28, 1.02, 0), cil(0.13, 0.08, 0.05, 0xb58a3c, 0.28, 1.1, 0), bola(0.06, 0xc0603a, -0.28, 1.08, 0));
  // Narrativa: libros, sillón de lectura y papeles arrugados.
  alfombra(2.1, -4.3, 5.2, 2.7, 0xe0b566); estante(-0.55, -6.95, 1.15); lampara(2.15, -5.9);
  [[0.0, -3.3], [1.25, -3.1], [0.45, -2.9]].forEach(([x, z]) => s.add(malla(new THREE.IcosahedronGeometry(0.075, 0), mat(0xffffff), x, 0.09, z)));
  s.add(cil(0.17, 0.13, 0.34, 0x9b7650, -0.55, 0.17, -4.1));
  // Dirección: mesa de reunión con sillas.
  alfombra(7.4, -2.95, 3.4, 1.7, 0x8c7f8a); silla(6.75, -2.1, Math.PI, 0xc0603a); silla(8.05, -2.1, Math.PI, 0x33507a); estante(11.35, -6.95, 1.5);
  s.add(caja(0.42, 0.012, 0.3, 0xffffff, 7.15, 0.91, -2.85, 0.004), caja(0.42, 0.012, 0.3, 0xffffff, 7.75, 0.91, -2.75, 0.004), cil(0.04, 0.035, 0.1, 0xc0603a, 8.2, 0.95, -3.05), planta(5.95, -6.7, 0.75));
  // Contacto: cabina para llamadas.
  g(12.3, 3.2, -Math.PI / 2, caja(1.2, 2, 0.08, 0x3f7d78, 0, 1, -0.55, 0.03), caja(0.08, 2, 1.1, 0x3f7d78, -0.6, 1, 0, 0.03), caja(0.08, 2, 1.1, 0x3f7d78, 0.6, 1, 0, 0.03), caja(1.28, 0.08, 1.2, 0x356b67, 0, 2.02, 0, 0.03), caja(0.8, 0.06, 0.3, C.madera, 0, 0.95, -0.36, 0.02), caja(0.2, 0.07, 0.16, C.tinta, 0, 1.01, -0.36, 0.02), cil(0.17, 0.17, 0.06, 0xd9a441, 0, 0.62, 0.1), cil(0.025, 0.025, 0.6, C.tinta, 0, 0.3, 0.1, 8));
  alfombra(8.2, 5.75, 3.2, 1.4, 0x7fa39a); g(8.2, 5.55, 0, cil(0.36, 0.36, 0.05, C.madera, 0, 0.34, 0, 28), cil(0.03, 0.03, 0.33, C.maderaO, 0, 0.17, 0, 8), cil(0.035, 0.03, 0.08, 0xffffff, 0.12, 0.41, 0.05));
  // Cierre: sillas para el cliente y la campana que suena cuando alguien paga.
  alfombra(-0.7, 4.8, 7.8, 3, 0xb58a5a); silla(-1, 5.75, Math.PI, 0x7c8fa8); silla(1.95, 5.75, Math.PI, 0x7c8fa8); silla(2.55, 5.8, Math.PI + 0.2, 0x7c8fa8);
  g(3.4, 3.1, 0, cil(0.2, 0.22, 0.04, C.maderaO, 0, 0.02, 0), cil(0.022, 0.022, 1.3, C.maderaO, 0, 0.65, 0, 8), caja(0.4, 0.035, 0.035, C.maderaO, -0.17, 1.3, 0, 0.01), malla(new THREE.CylinderGeometry(0.05, 0.15, 0.2, 24), mat(0xd9a441, 0.35), -0.3, 1.13, 0), bola(0.03, C.tinta, -0.3, 1.01, 0));
  // Mercadeo: set de grabación.
  alfombra(-9.4, 4.7, 6.6, 3, 0xe3a083);
  g(-10.05, 6.1, Math.PI + 0.42, ...[-0.6, 0.6, Math.PI].map((a) => { const p = cil(0.014, 0.014, 1.12, C.tinta, Math.sin(a) * 0.17, 0.54, Math.cos(a) * 0.17, 8); p.rotation.set(Math.cos(a) * -0.32, 0, Math.sin(a) * 0.32); return p; }), caja(0.26, 0.2, 0.32, C.tinta, 0, 1.18, 0, 0.03), cil(0.07, 0.07, 0.14, 0x55585f, 0, 1.18, 0.22), caja(0.06, 0.08, 0.14, C.tinta, 0, 1.31, -0.04, 0.01)).children[4].rotation.x = Math.PI / 2;
  g(-13, 3.4, 0.9, cil(0.018, 0.018, 1.6, C.tinta, 0, 0.8, 0, 8), cil(0.2, 0.22, 0.03, C.tinta, 0, 0.015, 0), (() => { const l = caja(0.62, 0.62, 0.12, 0xfffaf0, 0, 1.6, 0.06, 0.03); l.rotation.x = 0.35; return l; })());
  g(-7.7, 2.05, 0, ...[0.34, 0.52, 0.42, 0.7].map((h, i) => caja(0.16, h, 0.16, [0xc0603a, 0xd9a441, 0x6d7442, 0x33507a][i], -0.33 + i * 0.22, h / 2 + 0.03, 0, 0.015)));
}
