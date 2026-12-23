// Wangan Neo-Shuto: jembatan gantung di atas teluk, garis langit seberang laut, kincir raksasa, dan terowongan sodium.
import { THREE, mat, FOG, NOISE } from '../gfx/common.js';
import { makeWater, makeSkyTraffic, c3 } from './parts.js';
import { groundPlane, footbridge } from './a_jakarta.js';
import { canvas } from '../gfx/textures.js';
import { mod } from '../../../shared/mathx.js';

const TONE = ['#3c4660', '#46506a', '#525a70', '#3a4256', '#5a6078'];

export function wangan(w) {
  const { T, th, geo: g, r, place, q, atlas } = w;
  w.root.add(makeWater(-4, th, { deep: '#04101f', shallow: '#0d2a44' }));
  slab(w, -860, 860, -1000, -118, -1, '#4b4e58');
  slab(w, -1100, 1100, 420, 1100, -1.4, '#3a3d47');
  for (const [x, z, a, b] of [[790, -60, 150, 190], [-800, -40, 150, 180]]) slab(w, x - a, x + a, z - b, z + b, -1.1, '#474a54');
  suspension(w);
  // garis langit di seberang teluk dan di dalam pulau
  const row = (x0, x1, z, dz, h0, h1, n) => { for (let k = 0; k < n; k++) { const x = r.range(x0, x1), zz = z + (r() - 0.5) * dz, a = r.range(18, 44), b = r.range(18, 44); if (!place.rect(x, zz, a, b, 0, 4, 12)) continue; const h = r.range(h0, h1) * (0.6 + 0.8 * r() ** 2), st = r.int(0, 3); w.buildings.push({ x, z: zz, y: -1.2, w: a, d: b, h, ry: 0, seed: r(), style: st, lit: r.range(0.25, 0.55), col: r.pick(TONE) }); if (h > 130) w.glows.push({ x, y: h + 6, z: zz, s: 9, c: '#ff2020', k: 1.5, blink: r() + 0.1 }); else if (h > 60 && r.chance(0.3)) w.signs.push({ x, y: h * r.range(0.4, 0.75), z: zz + (zz > 0 ? -1 : 1) * (b / 2 + 0.4), ry: zz > 0 ? Math.PI : 0, w: a * 0.8, h: a * 0.3, uv: r.pick(atlas.L), mode: 2 }); } };
  row(-1000, 1000, 560, 200, 60, 230, Math.round(110 * q.dens)); row(-820, 820, -720, 240, 50, 200, Math.round(110 * q.dens)); row(-430, 430, -250, 170, 18, 60, Math.round(60 * q.dens));
  ferris(w, 210, 66, -232, 0.25, 58);
  lattice(w, 800, -1, -62, 150); lattice(w, -640, -1, -150, 120, '#ff3a1a');
  for (const [a, b] of [['bridge', 1], ['tunnel', 0]]) if (!b) portals(w, a);
  for (const f of [0.04, 0.16, 0.29, 0.45, 0.76, 0.88]) highway(w, T.at(f));
  // dinding peredam suara transparan & pilar jalan layang
  for (let i = 0; i < T.n; i += 13) { if (!T.bridge[i] || Math.abs(T.z[i]) < 14 || T.y[i] < 1.5) continue; const h = T.y[i] - 1.5 + 4; g.setTrack(null).at(T.x[i], -4, T.z[i], T.hd[i]).box(3, h - 1.2, 2.6, '#5c6270').box(T.hw[i] * 1.6, 1.3, 2.8, '#565b68', 0, h - 1.2).box(3.1, 0.14, 2.7, th.neonA, 2, 3); }
  for (let k = 0; k < 40; k++) { const x = r.range(-900, 900), z = r.chance(0.7) ? r.range(40, 380) : r.range(-100, -24); if (place.edge(x, z, 60) < 16) continue; w.glows.push({ x, y: -3.2, z, s: 3, c: r.pick(['#ff3030', '#30ff80', '#ffd080']), k: 1, blink: r() < 0.5 ? r() + 0.1 : 0 }); }
  boats(w);
  if (q.dens > 0.5) w.root.add(makeSkyTraffic([{ a: [-1100, 120, 300], b: [1100, 128, 260], v: 40 }, { a: [1100, 140, 240], b: [-1100, 132, 320], v: 48 }], Math.round(70 * q.dens)));
}

export function slab(w, x0, x1, z0, z1, y, col) {
  const { geo: g, th } = w, m = groundPlane(w, y, col, 1); m.scale.set(x1 - x0, 1, z1 - z0); m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  g.setTrack(null); const q = (a, b, c, d) => { g.at(0, 0, 0).quad([a, y - 6, b], [c, y - 6, d], [c, y, d], [a, y, b], '#3a3d47'); g.quad([a, y - 0.9, b], [c, y - 0.9, d], [c, y - 0.7, d], [a, y - 0.7, b], th.neonA, 1.1); };
  q(x0, z1 + 0.05, x1, z1 + 0.05); q(x1, z0 - 0.05, x0, z0 - 0.05); q(x1 + 0.05, z1, x1 + 0.05, z0); q(x0 - 0.05, z0, x0 - 0.05, z1);
}

function suspension(w) {
  const { T, geo: g, th } = w; let a = -Math.round(0.023 * T.n), b = Math.round(0.262 * T.n); const at = (i, lat, y) => { const k = mod(i, T.n); return [T.x[k] + T.rx[k] * lat, y, T.z[k] + T.rz[k] * lat]; };
  const t1 = Math.round(a + (b - a) * 0.27), t2 = Math.round(a + (b - a) * 0.73), H = 62; g.setTrack(null);
  const lat = T.hw[0] + T.shoulder + 2.4, deck = (i) => T.y[mod(i, T.n)];
  for (const t of [t1, t2]) {
    const y0 = deck(t), hd = T.hd[mod(t, T.n)];
    for (const s of [-1, 1]) { const p = at(t, s * lat, 0); g.at(p[0], -5, p[2], hd).box(3.4, y0 + 5, 4.2, '#8b93a6').box(2.6, H + 2, 3.2, '#b4bccf', 0.30, y0 + 5).box(2.7, 0.3, 3.3, '#7ff2ff', 3, y0 + H + 6.4); for (const z of [-1.66, 1.66]) g.push().local(s * -1.32, y0 + 5, z).box(0.12, H, 0.12, th.neonA, 3.2).pop(); w.glows.push({ x: p[0], y: y0 + H + 4, z: p[2], s: 16, c: '#ff2a2a', k: 1.4, blink: 0.2 }); }
    const c = at(t, 0, 0); g.at(c[0], 0, c[2], hd); for (const [y, h] of [[y0 - 3.4, 2], [y0 + 25, 3], [y0 + 43, 2.2], [y0 + H - 2, 3]]) g.box(lat * 2, h, 2.6, '#b4bccf', 0.26, y).box(lat * 2, 0.16, 2.7, th.neonA, 2.6, y + h * 0.2);
    // rangka silang
    for (const s of [-1, 1]) { const p = at(t, s * lat, 0), o = at(t, -s * lat, 0); g.at(0, 0, 0).bar([p[0], y0 + 28, p[2]], [o[0], y0 + 43, o[2]], 0.35, '#b4bccf', 0.24, 4); }
  }
  const cab = (i) => { if (i < t1) { const u = (i - a) / (t1 - a); return deck(i) + 2 + (H + 1) * (0.12 * u + 0.88 * u * u); } if (i > t2) { const u = (b - i) / (b - t2); return deck(i) + 2 + (H + 1) * (0.12 * u + 0.88 * u * u); } const u = (i - t1) / (t2 - t1) * 2 - 1; return deck(i) + 5 + (H - 2) * u * u; };
  g.at(0, 0, 0); const st = 7;
  for (const s of [-1, 1]) for (let i = a; i < b; i += st) {
    const e = Math.min(i + st, b), p = at(i, s * lat, cab(i)), q = at(e, s * lat, cab(e)); g.bar(p, q, 0.17, '#a9b3c8', 0.12, 5);
    if (cab(i) > deck(i) + 3) g.bar(at(i, s * lat, deck(i) + 0.4), p, 0.05, '#c8d2e6', 0.35, 4);
    w.glows.push({ x: p[0], y: p[1] + 0.4, z: p[2], s: 1.9, c: ((i / st) | 0) % 2 ? '#bfe8ff' : th.neonA, k: 1.1 });
  }
}

export function ferris(w, x, y, z, ry, R) {
  const { geo: g } = w; g.setTrack(null).at(x, y, z, ry);
  for (const s of [-1, 1]) { g.bar([s * 4, 0, 5], [s * 26, -y - 1, 12], 0.8, '#aab2c4', 0, 6); g.bar([s * 4, 0, -5], [s * 26, -y - 1, -12], 0.8, '#aab2c4', 0, 6); }
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832; g.push().local(Math.sin(a) * (R + 3), Math.cos(a) * (R + 3) - 2, 0).box(2.6, 3, 2.6, ['#ff5a7e', '#ffd36b', '#5ae0ff', '#9aff9a'][k % 4], 0.7).pop(); }
  const m = mat({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: c3(w.th.neonA) }, b: { value: c3('#ff3a8a') } },
    vs: 'varying vec2 vU; varying vec3 vP; void main(){ vU = position.xy; vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fs: `varying vec2 vU; varying vec3 vP; uniform vec3 a, b; ${FOG} void main(){ float r = length(vU), t = atan(vU.y, vU.x); float fw = fwidth(r) + 0.002; float sp = abs(fract(t * 24.0 / 6.2832) - 0.5) * 2.0; float w = smoothstep(0.012 / r + fw, 0.0, (1.0 - sp) * 0.13 * 1.0); float ring = smoothstep(0.012 + fw, 0.004, abs(r - 0.985)) * 1.6 + smoothstep(0.008 + fw, 0.002, abs(r - 0.72)) + smoothstep(0.03, 0.01, abs(r - 0.1));
      float wave = 0.5 + 0.5 * sin(r * 16.0 - uTime * 3.0 + t * 3.0); vec3 c = mix(a, b, 0.5 + 0.5 * sin(t * 2.0 + uTime * 0.7 + r * 5.0)); c = mix(c, vec3(1.0, 0.85, 0.4), smoothstep(0.8, 1.0, wave)); float k = (w * step(r, 0.985) * (0.35 + 1.3 * wave) + ring) * step(r, 1.0); gl_FragColor = vec4(c * k * 2.2 * (1.0 - fogAmount(vP) * 0.6), 0.0); }`,
  });
  const o = new THREE.Mesh(new THREE.CircleGeometry(1, 48), m); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(R); o.renderOrder = 4; w.root.add(o); w.place.circle(x, z, 30, 0);
}

// Menara kisi ala menara penyiaran Tokyo.
export function lattice(w, x, y, z, H, col = '#ff6a1f') {
  const { geo: g } = w; g.setTrack(null).at(x, y, z, 0.4); const R = (t) => 0.16 * H * (1 - t) ** 2.1 + 0.012 * H, n = 13, P = (t, k) => { const r = R(t); return [r * (k & 1 ? 1 : -1), t * H, r * (k & 2 ? 1 : -1)]; };
  for (let j = 0; j < n; j++) { const a = j / n, b = (j + 1) / n, c = j % 4 === 3 ? '#fff2e0' : col; for (let k = 0; k < 4; k++) g.bar(P(a, k), P(b, k), 0.011 * H * (1 - a * 0.75), c, 1.25, 4); for (const [u, v] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { g.bar(P(a, u), P(b, v), 0.004 * H, c, 0.9, 3); g.bar(P(a, v), P(b, u), 0.004 * H, c, 0.9, 3); g.bar(P(b, u), P(b, v), 0.005 * H, c, 0.9, 3); } }
  g.box(R(0.46) * 3.4, H * 0.035, R(0.46) * 3.4, '#ffe9c8', 1.5, H * 0.45).box(R(0.76) * 4, H * 0.025, R(0.76) * 4, '#ffe9c8', 1.5, H * 0.75).cyl(0.012 * H, 0.003 * H, H * 0.2, 6, '#fff2e0', 1.2, H); w.glows.push({ x, y: y + H * 1.2, z, s: 14, c: '#ff3030', k: 1.6, blink: 0.3 }, { x, y: y + H * 0.45, z, s: H * 0.7, c: col, k: 0.16 }); w.place.circle(x, z, H * 0.17, 0);
}

let hw;
function highwayTex() {
  if (hw) return hw; const [c, g] = canvas(1024, 512), S = [['湾岸線', 'WANGAN', '↑'], ['東京', 'TOKYO', '↖'], ['JAKARTA', '7.000 km', '↗'], ['出口', 'MIE AYAM 500 m', '→']];
  S.forEach(([a, b, d], i) => { g.save(); g.translate((i % 2) * 512, (i >> 1) * 256); g.fillStyle = '#0b6b45'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#eafff4'; g.lineWidth = 8; g.beginPath(); g.roundRect(12, 12, 488, 232, 20); g.stroke(); g.fillStyle = '#eafff4'; g.font = '700 92px Barlow, sans-serif'; g.fillText(a, 40, 122); g.font = '600 50px Barlow, sans-serif'; g.fillText(b, 42, 200); g.font = '700 130px Barlow, sans-serif'; g.textAlign = 'right'; g.fillText(d, 480, 160); g.restore(); });
  hw = new THREE.CanvasTexture(c); hw.colorSpace = THREE.SRGBColorSpace; hw.anisotropy = 4; return hw;
}
function highway(w, i) {
  const { T, geo: g } = w; if (T.tunnel[i]) return; const W = T.hw[i] + T.shoulder + 0.9, y = T.y[i], hd = T.hd[i]; g.setTrack(T, i).at(T.x[i], y, T.z[i], hd);
  for (const s of [-1, 1]) g.push().local(s * W, 0, 0).box(0.4, 7.6, 0.4, '#7a8294').pop(); for (const h of [6.4, 7.4]) g.box(W * 2, 0.22, 0.22, '#7a8294', 0, h); for (let k = -8; k < 8; k++) g.bar([(k / 8) * W, 6.5, 0], [((k + 0.5) / 8) * W, 7.5, 0], 0.05, '#7a8294', 0, 3);
  if (!w.hwMesh) { w.hwMat = mat({ side: THREE.DoubleSide, uniforms: { t: { value: highwayTex() } }, vs: 'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vec4 q = modelMatrix * vec4(position, 1.0); vP = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', fs: `varying vec2 vU; varying vec3 vP; uniform sampler2D t; ${FOG} void main(){ vec3 c = gl_FrontFacing ? texture2D(t, vU).rgb * 1.1 : vec3(0.03); gl_FragColor = vec4(applyFog(c, vP), 1.0); }` }); w.hwMesh = 1; w.hwK = 0; }
  for (const s of [-1, 1]) { const k = w.hwK++ % 4, p = new THREE.PlaneGeometry(5.6, 2.8), u = p.attributes.uv; for (let j = 0; j < 4; j++) u.setXY(j, (u.getX(j) + (k % 2)) / 2, (u.getY(j) + 1 - (k >> 1)) / 2); const o = new THREE.Mesh(p, w.hwMat); o.position.set(T.x[i] - s * T.rx[i] * W * 0.42 - Math.sin(hd) * 0.4, y + 6.9, T.z[i] - s * T.rz[i] * W * 0.42 - Math.cos(hd) * 0.4); o.rotation.y = hd + Math.PI; w.root.add(o); }
}

function portals(w, key) {
  const { T, geo: g, th, atlas } = w;
  for (let i = 0; i < T.n; i++) {
    const p = T[key][mod(i - 1, T.n)], c = T[key][i]; if (!!p === !!c) continue; const W = T.hw[i] + T.shoulder + 0.4, y = T.y[i], hd = T.hd[i] + (c ? 0 : Math.PI);
    g.setTrack(T, i).at(T.x[i], y, T.z[i], hd); for (const s of [-1, 1]) g.push().local(s * (W + 5), 0, 0.5).box(10, 9.6, 1.6, '#6a6f7e').box(10.05, 0.2, 1.7, th.neonB, 2.6, 8.6).pop(); g.box(W * 2 + 0.2, 2.7, 1.6, '#6a6f7e', 0, 6.95).push().local(0, 0, -0.35).box(W * 2, 0.22, 1.7, th.neonB, 3, 6.8).pop();
    w.signs.push({ x: T.x[i] - Math.sin(hd) * 0.6, y: y + 8.3, z: T.z[i] - Math.cos(hd) * 0.6, ry: hd + Math.PI, w: 7.4, h: 1.9, uv: atlas.L[c ? 1 : 2], mode: 2 });
  }
}

function boats(w) {
  const { geo: g, r, th } = w; g.setTrack(null);
  for (let k = 0; k < 9; k++) { const x = r.range(-800, 800), z = r.range(70, 340); g.at(x, -4.4, z, r() * 6).box(4, 1.6, 15, '#2a2f3c').box(3.4, 1.4, 6, '#d8dfec', 0.15, 1.6).box(3.5, 0.2, 9, r.pick([th.neonA, '#ff3a8a', '#ffd36b']), 2.4, 1.5).box(4.05, 0.12, 15.1, '#ffd36b', 1.8, 1.1); w.glows.push({ x, y: -0.5, z, s: 9, c: '#ffd9a0', k: 0.5 }); }
  // kapal pesiar
  g.at(-330, -4.5, 250, 1.4).box(20, 7, 120, '#e8ecf4', 0.05); for (let j = 0; j < 5; j++) { g.box(18 - j * 1.4, 2.6, 100 - j * 12, '#f2f5fa', 0.08, 7 + j * 2.8).box(18.2 - j * 1.4, 0.7, 100.2 - j * 12, j % 2 ? '#ffd9a0' : '#a8e6ff', 1.7, 8 + j * 2.8); }
}
export { footbridge, NOISE };
