// Abre el taller modelado en Blender. La luz ya viene calculada: aquí solo se muestra.
import * as THREE from 'three';

export const PERSONAS = { // dónde está cada quien y si trabaja de pie; igual que en modelo3d/gente.py
  tobias: [-11.8, -4.9], irene: [-8.7, -4.9], bruno: [-4.1, -4.9], lucia: [0.6, -4.9], olga: [3.7, -4.9], renata: [7.4, -3.9, true], sebastian: [10.4, -4.9],
  matias: [5.9, 4.1], paloma: [10.4, 4.1], julian: [-3.6, 4.4, true], adela: [-0.7, 4.1], ramiro: [2.2, 4.1], noa: [-11.4, 4.4, true], felix: [-7.7, 4.1],
};

async function abre(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('No se pudo abrir el taller');
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const imagen = async (url) => {
  const t = await new THREE.TextureLoader().loadAsync(url);
  Object.assign(t, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }); return t;
};

export async function taller() {
  const [bytes, luz] = await Promise.all([abre('./taller.bin?v=b6ce3d02e0'), imagen(innerWidth > 860 ? './luz.webp?v=b6ce3d02e0' : './luz-liviana.webp?v=b6ce3d02e0')]);
  const largo = new DataView(bytes).getUint32(0, true), { rango, partes } = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, largo))), base = 4 + largo;
  const tinte = new THREE.Color(rango, rango, rango);
  const conMapa = new THREE.MeshBasicMaterial({ map: luz, color: tinte });
  const conColor = new THREE.MeshBasicMaterial({ vertexColors: true, color: tinte });
  conColor.onBeforeCompile = (m) => { m.vertexShader = m.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n vColor.rgb = pow( vColor.rgb, vec3( 2.2 ) );'); };
  const forma = (p) => {
    const g = new THREE.BufferGeometry(), tira = (T, ini, n) => new T(bytes, base + ini, n);
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(tira(Uint16Array, p.pos, p.n * 4), 4), 3, 0));
    if (p.color != null) g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(tira(Uint8Array, p.color, p.n * 4), 4), 3, 0, true));
    if (p.uv != null) g.setAttribute('uv', new THREE.BufferAttribute(tira(Uint16Array, p.uv, p.n * 2), 2, true));
    g.setIndex(new THREE.BufferAttribute(tira(p.n < 65536 ? Uint16Array : Uint32Array, p.ind, p.i), 1)); return g;
  };
  // Las posiciones vienen en enteros: un grupo interno les devuelve la escala.
  const pieza = (id, mat) => { const p = partes[id], m = new THREE.Mesh(forma(p), mat), g = new THREE.Group(); m.position.fromArray(p.min); m.scale.setScalar(p.paso); m.frustumCulled = false; g.add(m); return g; };

  const grupo = new THREE.Group(), gente = {}, pantallas = {};
  grupo.add(pieza('mapa', conMapa), pieza('vertice', conColor));
  const vidrio = pieza('vidrio', new THREE.MeshBasicMaterial({ color: 0xdff1f3, transparent: true, opacity: 0.16, depthWrite: false })); vidrio.children[0].renderOrder = 3; grupo.add(vidrio);
  for (const id of Object.keys(partes)) if (id.startsWith('luz:')) { const m = new THREE.MeshBasicMaterial({ color: 0x20343a }), p = pieza(id, m); grupo.add(p); const c = partes[id], g = p.children[0].geometry; g.computeBoundingBox(); pantallas[id.slice(4)] = { m, centro: g.boundingBox.getCenter(new THREE.Vector3()).multiplyScalar(c.paso).add(new THREE.Vector3(...c.min)) }; }
  for (const [id, [x, z, pie]] of Object.entries(PERSONAS)) {
    const q = (n) => pieza(`${id}:${n}`, conColor), g = q('piernas'), tronco = q('tronco'), cabeza = q('cabeza');
    g.position.set(x, 0.02, z); tronco.position.y = pie ? 0.8 : 0.5; cabeza.position.y = 0.735;
    const brazos = [0, 1].map((i) => { const s = i ? 1 : -1, h = q(`brazo${i}`), codo = q(`codo${i}`); h.position.set(s * 0.198, 0.405, 0); h.rotation.set(pie ? -0.05 : -0.55, 0, s * 0.1); codo.position.y = -0.255; codo.rotation.x = pie ? -0.2 : -1.05; h.add(codo); tronco.add(h); return { h, codo }; });
    tronco.add(cabeza); g.add(tronco); grupo.add(g); gente[id] = { g, tronco, cabeza, brazos, x, z, pie };
  }
  return { grupo, gente, pantallas };
}
