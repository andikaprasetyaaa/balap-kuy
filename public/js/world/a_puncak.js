// Puncak Kabut: tikungan gunung di antara kebun teh, pinus berkabut, warung jagung bakar, dan lampu kota di lembah.
import { Terrain, terrainMaterial, makeTrees, scatter } from './terrain.js';
import { rooftop } from './a_jakarta.js';
import { fbm2, mod } from '../../../shared/mathx.js';

export function puncak(w) {
  const { T, th, geo: g, r, q, place, atlas } = w;
  const X0 = 280, Z0 = 45;
  const base = (x, z) => { const m = fbm2(x * 0.0042 + 3, z * 0.0042 + 7), n = fbm2(x * 0.016, z * 0.016 + 5), v = Math.max(0, Math.hypot(x - X0, z - Z0) - 420); return 6 + (x + 128) * 0.032 + m * 58 - 14 + n * 9 - v * 0.055 + Math.max(0, fbm2(x * 0.0016 + 2, z * 0.0016 + 4) - 0.48) * v * 0.42; };
  const ter = (w.ter = new Terrain(w, { cell: 6.5, near: 70, pad: 1500, blend: 30, base }));
  w.root.add(ter.mesh(terrainMaterial(w, 0, { a: '#4c7a2a', b: '#6a4c34', r: '#5a5a5c', g: '#46602c' })));
  // pohon
  const tr = [], n = Math.round(1500 * q.dens);
  scatter(w, n, 4.5, 95, (x, z, e) => { const f = fbm2(x * 0.011 + 3, z * 0.011); if (f < 0.42 && e > 12 && r.chance(0.75)) return false; const k = r.chance(0.14) ? 1 : 0, s = r.range(5.5, 10) * (e < 9 ? 0.75 : 1); tr.push({ x, y: ter.at(x, z) - 0.4, z, s, k }); });
  for (let i = 0; i < n * 0.5; i++) { const a = r() * 6.28, d = r.range(330, 760), x = X0 + Math.cos(a) * d, z = Z0 + Math.sin(a) * d * 0.8; if (fbm2(x * 0.006 + 3, z * 0.006) > 0.47) tr.push({ x, y: ter.at(x, z) - 0.6, z, s: r.range(10, 17), k: 0 }); }
  scatter(w, 900 * q.dens, 2.6, 16, (x, z) => { tr.push({ x, y: ter.at(x, z) - 0.5, z, s: r.range(0.8, 1.7), k: 1 }); }); w.root.add(makeTrees(tr, w));
  // warung pinggir jalan
  for (const f of [0.03, 0.115, 0.24, 0.36, 0.45, 0.545, 0.65, 0.76, 0.87, 0.93]) for (const sd of r.chance(0.5) ? [1, -1] : [-1, 1]) if (stall(w, T.at(f), sd)) break;
  // kampung bertingkat di lereng
  for (let k = 0; k < 46 * q.dens; k++) { const a = r() * 6.28, d = r.range(60, 330), x = X0 + Math.cos(a) * d * 1.35, z = Z0 + Math.sin(a) * d * 0.8, W = r.range(6, 9), D = r.range(6, 9); if (!place.rect(x, z, W, D, a, 2, 9)) continue; const y = Math.min(ter.at(x, z), ter.at(x + 3, z + 3), ter.at(x - 3, z - 3)), h = r.range(3.6, 7) + 1.5; w.buildings.push({ x, y: y - 1.5, z, w: W, d: D, h, ry: a, seed: r(), style: 0, lit: 0.75, col: r.pick(['#8a7f74', '#7d8a8a', '#94836f', '#a3785e']) }); roof(g, x, y - 1.5 + h, z, a, W + 1.4, D + 1.4, 2.2, r.pick(['#8a3f28', '#6a3024', '#4c4a50'])); }
  // lampu kota jauh di lembah
  for (let k = 0; k < 420 * q.dens; k++) { const a = r.range(2.2, 4.4) + (r() - 0.5), d = r.range(520, 1500), x = X0 + Math.cos(a) * d, z = Z0 + Math.sin(a) * d; w.glows.push({ x, y: ter.at(x, z) + 3, z, s: r.range(3, 7), c: r.pick(['#ffb45a', '#ffd9a0', '#9adfff', '#ff7ab0']), k: r.range(0.35, 0.9) }); }
  // gerbang kabut & rambu neon tiap tikungan tajam
  let last = -99; for (let i = 0; i < T.n; i++) if (Math.abs(T.k[i]) > 0.03 && i - last > 60) { last = i; const sd = -Math.sign(T.k[i]) || 1; w.roadSign(i, sd, 2.4, 2.9, 4.6, 1.72, r.pick(atlas.L), { mode: 2, turn: 0.9 }); legs(w, i, sd, 2.4, 2.1, 4.2); }
  lanterns(w);
}

export function roof(g, x, y, z, ry, W, D, h, col, e = 0) {
  g.setTrack(null).at(x, y, z, ry); const a = W / 2, b = D / 2;
  g.quad([-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0], col, e).quad([a, 0, -b], [-a, 0, -b], [-a, h, 0], [a, h, 0], col, e).quad([a, 0, b], [a, 0, -b], [a, h, 0], [a, h, 0], '#6a5a4a').quad([-a, 0, -b], [-a, 0, b], [-a, h, 0], [-a, h, 0], '#6a5a4a');
}
export function legs(w, i, sd, off, h, W) { const { T, geo: g } = w, lat = sd * (T.hw[i] + T.shoulder + off + 0.06); g.setTrack(T, i).at(T.x[i] + T.rx[i] * lat, T.y[i] - 1.4, T.z[i] + T.rz[i] * lat, T.hd[i]); for (const s of [-1, 1]) g.push().local(0, 0, s * W * 0.35).box(0.14, h + 1.5, 0.14, '#4a4d55').pop(); }

function stall(w, i, sd) {
  const { T, geo: g, r, place, atlas, th } = w, off = 4.6, p = place.side(i, sd * (T.hw[i] + T.shoulder + off + 2)); if (!place.rect(p.x, p.z, 4.6, 9, p.hd, 1, 1.6)) return false;
  const ry = Math.atan2(-sd * T.rx[i], -sd * T.rz[i]), y = p.y - 0.25; g.setTrack(T, i).at(p.x, y, p.z, ry);
  g.box(9.4, 0.3, 5, '#5a4634').push().local(0, 0.3, -1.9).box(9, 2.7, 0.15, '#7a5b3c').pop(); for (const s of [-1, 1]) { g.push().local(s * 4.4, 0.3, 0).box(0.14, 2.7, 3.9, '#6a4e34').pop(); g.push().local(s * 4.4, 0.3, 2.1).box(0.14, 2.6, 0.14, '#3a2a1c').pop(); }
  g.push().local(0, 0.3, 1.1).box(7.6, 1.05, 0.7, '#8a5a34').box(7.7, 0.08, 0.8, '#c08a50', 0.15, 1.05); for (let k = 0; k < 8; k++) g.push().local(-3.3 + k * 0.92, 1.13, 0).box(0.34, 0.36, 0.34, r.pick(['#ffd400', '#e8413c', '#7adf6a', '#f2ede0']), 0.6).pop(); g.pop();
  g.push().local(0, 2.2, -0.2).box(8.6, 0.06, 0.12, '#ffdca0', 5).pop();
  const a = 5.1; g.quad([-a, 2.9, 3.1], [a, 2.9, 3.1], [a, 4.3, -2.6], [-a, 4.3, -2.6], '#9a3b28').quad([a, 2.86, 3.1], [-a, 2.86, 3.1], [-a, 4.26, -2.6], [a, 4.26, -2.6], '#ffb45a', 0.5);
  w.signs.push({ x: p.x + Math.sin(ry) * 3.2, y: y + 3.9, z: p.z + Math.cos(ry) * 3.2, ry, w: 5.4, h: 2.02, uv: atlas.H[r.pick([0, 2, 7, 8, 9, 13, 14])], mode: r.chance(0.2) ? 1 : 0 });
  for (let k = 0; k < 9; k++) w.glows.push({ x: p.x + Math.sin(ry) * 3.3 + Math.cos(ry) * (k - 4) * 1.1, y: y + 2.75 + Math.abs(k - 4) * 0.04, z: p.z + Math.cos(ry) * 3.3 - Math.sin(ry) * (k - 4) * 1.1, s: 0.75, c: k % 2 ? th.neonA : '#ffd36b', k: 1.4 });
  w.glows.push({ x: p.x + Math.sin(ry) * 1.5, y: y + 2, z: p.z + Math.cos(ry) * 1.5, s: 9, c: '#ffb050', k: 0.45 }); return true;
}

// Lampion di sepanjang tepi tikungan.
export function lanterns(w, cols = ['#ff7ad9', '#ffb040', '#19f0d0']) {
  const { T, geo: g, r } = w; let c = 0;
  for (let i = 0; i < T.n; i += 7) { if (Math.abs(T.k[i]) < 0.02) continue; const sd = -Math.sign(T.k[i]) || 1, lat = sd * (T.hw[i] + T.shoulder + 1.1), x = T.x[i] + T.rx[i] * lat, z = T.z[i] + T.rz[i] * lat, y = T.y[i], col = cols[c++ % cols.length]; g.setTrack(T, i).at(x, y - 1, z).box(0.07, 2.5, 0.07, '#3a3d45').at(x, y + 1.45, z).lathe([[0.04, 0], [0.2, 0.1], [0.24, 0.26], [0.2, 0.42], [0.04, 0.52]], 8, col, 2.4); w.glows.push({ x, y: y + 1.7, z, s: 2.6, c: col, k: 0.55 }); }
}
export { rooftop, mod };
