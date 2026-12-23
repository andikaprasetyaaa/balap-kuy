// Pesisir Bali: jalan tebing saat senja, pura berundak, penjor, palem, dan laut keemasan.
import { Terrain, terrainMaterial, makePalms, makeTrees, makeRocks, scatter } from './terrain.js';
import { makeWater } from './parts.js';
import { gunungan } from './a_jakarta.js';
import { roof } from './a_puncak.js';
import { fbm2, lerp, smoothstep } from '../../../shared/mathx.js';

const BATA = '#b5583a', BATU = '#8f8a80', HITAM = '#2c2826';

export function inside(T, x, z) { let c = false; for (let i = 0, j = T.n - 4; i < T.n; j = i, i += 4) if (T.z[i] > z !== T.z[j] > z && x < ((T.x[j] - T.x[i]) * (z - T.z[i])) / (T.z[j] - T.z[i]) + T.x[i]) c = !c; return c; }

export function bali(w) {
  const { T, th, geo: g, r, q, place } = w, SEA = 0;
  const base = (x, z, d) => { const n = fbm2(x * 0.009 + 2, z * 0.009 + 8), i = inside(T, x, z); if (i) { const c = smoothstep(260, 0, Math.hypot(x - 480, z - 190)); return 6 + n * 24 + c * 26; } return lerp(9 + n * 8, -9, smoothstep(18, 96, d + (n - 0.5) * 70)); };
  const ter = (w.ter = new Terrain(w, { cell: 6.5, near: 110, pad: 700, blend: 34, base })); w.root.add(ter.mesh(terrainMaterial(w, 2, { a: '#7a9a3c', b: '#d8ac7c', r: '#8d7a70', g: '#5c7c34', sea: SEA }))); w.root.add(makeWater(SEA, th, { deep: '#1a2a5a', shallow: '#3a7a8a', foam: 0.8, size: 5000 }));
  const palms = [], trees = [], rocks = [], N = Math.round(560 * q.dens);
  scatter(w, N, 3.6, 70, (x, z, e) => { const y = ter.at(x, z); if (y < 0.7) return false; palms.push({ x, y: y - 0.15, z, s: r.range(0.85, 1.45), r: r() * 6.28 }); });
  scatter(w, 900 * q.dens, 2.4, 34, (x, z, e) => { const y = ter.at(x, z); if (y < 1.2) return false; const big = e > 9 && r.chance(0.25); trees.push({ x, y: y - (big ? 0.5 : 0.75), z, s: big ? r.range(3.4, 5.6) : r.range(1, 2.1), k: 1 }); });
  scatter(w, 260 * q.dens, 3, 80, (x, z) => { const y = ter.at(x, z); rocks.push({ x, y: y - 0.2, z, s: r.range(0.4, y < 2 ? 3.6 : 1.4), h: r.range(0.6, 1.3), r: r() * 6 }); });
  w.root.add(makePalms(palms, w)); if (trees.length) w.root.add(makeTrees(trees, w)); w.root.add(makeRocks(rocks, w, '#7a6a62'));
  for (const f of [0.012, 0.3, 0.555, 0.80]) gate(w, T.at(f));
  meru(w, 480, 190, 11); for (const [x, z, n] of [[446, 176, 7], [512, 210, 7], [470, 226, 5], [505, 160, 5]]) meru(w, x, z, n);
  temple(w, 480, 190);
  // penjor melengkung di sepanjang jalan
  for (let i = 10; i < T.n; i += 19) { const sd = (i / 19 | 0) % 2 ? 1 : -1; if (Math.abs(T.k[i]) > 0.02) continue; penjor(w, i, sd); }
  // kampung & bar pantai
  for (let k = 0; k < 60 * q.dens; k++) { const a = r() * 6.28, d = r.range(20, 210), x = 420 + Math.cos(a) * d * 1.6, z = 190 + Math.sin(a) * d * 0.7, W = r.range(6, 9), D = r.range(6, 9); if (!inside(T, x, z) || !place.rect(x, z, W, D, a, 3, 8)) continue; const y = ter.at(x, z) - 0.6; w.buildings.push({ x, y, z, w: W, d: D, h: 4.2, ry: a, seed: r(), style: 0, lit: 0.8, col: r.pick(['#d8c3a4', '#c98a6a', '#b9a68a']) }); roof(g, x, y + 4.2, z, a, W + 2, D + 2, 3, r.pick(['#8a4a2c', '#7a5a38', '#a2603a'])); w.glows.push({ x, y: y + 3, z, s: 8, c: '#ffb050', k: 0.35 }); }
  for (let k = 0; k < 12; k++) { const i = r.int(0, T.n - 1), p = place.side(i, (inside(T, T.x[i] + T.rx[i] * 20, T.z[i] + T.rz[i] * 20) ? -1 : 1) * (T.hw[i] + r.range(110, 210))); if (ter.at(p.x, p.z) > -1) continue; jukung(w, p.x, SEA, p.z, r() * 6.28); }
  gunungan(w, 1080, 0, -190, 90, '#ffd36b', '#ff5f9e');
  for (let i = 30; i < T.n; i += 118) w.roadSign(i, r.chance(0.5) ? 1 : -1, 2.2, 3.6, 5.2, 1.95, r.pick([w.atlas.L[2], w.atlas.L[4], w.atlas.L[3], w.atlas.H[8], w.atlas.H[13]]), { mode: 2, turn: 0.6 });
}

// Candi bentar: gapura terbelah di kiri-kanan jalan.
export function gate(w, i, col = BATA, trim = BATU, glow) {
  const { T, geo: g, th } = w, W = T.hw[i] + T.shoulder + 0.75;
  for (const sd of [-1, 1]) {
    const y = T.y[i] - 0.4; g.setTrack(T, i).at(T.x[i] + T.rx[i] * sd * W, y, T.z[i] + T.rz[i] * sd * W, Math.atan2(-T.rz[i] * sd, T.rx[i] * sd)); // +x lokal = menjauh dari jalan
    let h = 0; const N = 9;
    for (let k = 0; k < N; k++) { const t = k / N, a = lerp(5.4, 0.7, t ** 0.85), d = lerp(2.6, 0.7, t), hh = lerp(1.7, 0.8, t); g.push().local(a / 2, h, 0).box(a, hh, d, col).box(a + 0.24, 0.17, d + 0.3, trim, 0, hh - 0.17).pop(); if (k < N - 1) for (const s of [-1, 1]) { g.push().local(a + 0.02, h + hh, s * d * 0.42).lathe([[0.2, 0], [0.1, 0.28], [0.02, 0.7]], 4, trim, 0, true).pop(); } if (k % 2 === 0) g.push().local(a * 0.52, h + 0.35, 0).box(0.8, hh * 0.45, d + 0.12, trim).pop(); h += hh; }
    g.push().local(0.3, h, 0).lathe([[0.32, 0], [0.4, 0.3], [0.05, 1.6]], 4, '#ffcf5a', 0.9, true).pop(); g.push().local(0.02, 0, 0).box(0.05, h * 0.96, 0.1, glow || th.neonA, 3).pop();
    for (const s of [-1, 1]) umbrella(g, 6.6, 0, s * 1.8, s > 0 ? '#ffcf3a' : '#f4f0e6');
    w.glows.push({ x: T.x[i] + T.rx[i] * sd * (W + 1.6), y: y + 1.2, z: T.z[i] + T.rz[i] * sd * (W + 1.6), s: 9, c: '#ffa040', k: 0.5 });
  }
}
function umbrella(g, x, y, z, col) { g.push().local(x, y, z).box(0.07, 4, 0.07, '#7a4a2a').push().local(0, 3.4, 0).lathe([[1.05, 0], [0.95, 0.34], [0.04, 0.9]], 12, col, 0.12).lathe([[1.05, 0], [1.02, -0.26]], 12, '#c2362a', 0.1).lathe([[0.04, 0.88], [1.0, 0.1]], 12, col, 0.1).pop().pop(); }
export function meru(w, x, z, n, s = 1, y0) {
  const { geo: g, ter } = w, y = y0 ?? ter.at(x, z) - 0.4; if (!w.place.circle(x, z, 6 * s, 2)) return; g.setTrack(null).at(x, y, z, 0.3, 0, 0, s).box(8, 1.6, 8, BATU).box(6.6, 1, 6.6, BATA, 0, 1.6).box(4.4, 3, 4.4, '#7a3a22', 0, 2.6).box(4.5, 0.18, 4.5, '#ffcf5a', 0.7, 5.3); let h = 5.6;
  for (let k = 0; k < n; k++) { const t = k / n, a = lerp(4.6, 1.3, t); g.lathe([[a * 1.5, h], [a * 1.42, h + 0.25], [a * 0.62, h + 1.25]], 4, HITAM, 0, true).lathe([[a * 0.66, h], [a * 1.5, h]], 4, '#3a2418', 0, true).push().local(0, h + 1.2, 0).box(a * 0.85, 0.55, a * 0.85, '#8a4526').pop().lathe([[a * 1.5, h + 0.01], [a * 1.5, h + 0.09]], 4, '#ffcf5a', 0.8, true); h += 1.75; } g.lathe([[0.3, h - 0.3], [0.34, h + 0.2], [0.03, h + 1.7]], 6, '#ffcf5a', 1);
  w.glows.push({ x, y: y + 4, z, s: 16 * s, c: '#ffa040', k: 0.35 });
}
function temple(w, x, z) { const { geo: g, ter } = w; g.setTrack(null); for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.2832, b = ((k + 1) / 28) * 6.2832, X = x + Math.cos(a) * 62, Z = z + Math.sin(a) * 44, y = ter.at(X, Z); if (w.place.edge(X, Z, 20) < 5) continue; g.at(X, y - 1.5, Z, -a).box(0.9, 4, 8.6, BATA).box(1.2, 0.3, 8.8, BATU, 0, 4); if (k % 4 === 0) g.lathe([[1, 4], [0.9, 5], [0.05, 7.4]], 4, BATU, 0, true); if (b) continue; } }
function penjor(w, i, sd) {
  const { T, geo: g } = w, lat = sd * (T.hw[i] + T.shoulder + 1.05), x = T.x[i] + T.rx[i] * lat, z = T.z[i] + T.rz[i] * lat, y = T.y[i] - 0.4, dx = -sd * T.rx[i], dz = -sd * T.rz[i]; g.setTrack(T, i).at(x, y, z); let p = [0, 0, 0]; const n = 9;
  for (let k = 1; k <= n; k++) { const t = k / n, o = 3.4 * t ** 3.2, h = 9.2 * t - 2.6 * t ** 6, q = [dx * o, h, dz * o]; g.bar(p, q, 0.075 * (1 - t * 0.6), '#c9b06a', 0.05, 4); if (k > 2) { const l = 0.45 + 0.35 * (k % 2); g.quad([q[0] - 0.16, q[1] - l, q[2]], [q[0] + 0.16, q[1] - l, q[2]], [q[0] + 0.05, q[1], q[2]], [q[0] - 0.05, q[1], q[2]], k % 2 ? '#ffe08a' : '#fff6d8', 0.35).quad([q[0] + 0.16, q[1] - l, q[2]], [q[0] - 0.16, q[1] - l, q[2]], [q[0] - 0.05, q[1], q[2]], [q[0] + 0.05, q[1], q[2]], k % 2 ? '#ffe08a' : '#fff6d8', 0.35); } p = q; }
  g.push().local(p[0], p[1] - 1.7, p[2]).lathe([[0.03, 1.7], [0.05, 1.2], [0.24, 1.0], [0.28, 0.7], [0.06, 0.2], [0.02, 0]], 8, w.th.neonB, 1.7).pop(); w.glows.push({ x: x + p[0], y: y + p[1] - 1, z: z + p[2], s: 2.6, c: w.th.neonB, k: 0.6 });
}
function jukung(w, x, y, z, ry) { const { geo: g, r, th } = w, c = r.pick(['#2f8ac2', '#e8e2d2', '#c23a4a', '#ffd36b']); g.setTrack(null).at(x, y - 0.25, z, ry).lathe([[0, 0], [0, 0]], 3, c); for (const s of [-1, 1]) g.quad([0, 0, s * 4], [s * 0.7, 0.9, 0], [0, 1.4, s * -4.4], [0, 0, -s * 3], c); g.box(1, 0.8, 7, c).push().local(0, 0.9, 0); for (const a of [-1.6, 1.6]) g.bar([-3, 0, a], [3, 0, a], 0.07, '#e8e2d2', 0, 4); for (const a of [-3, 3]) g.bar([a, -0.35, -3], [a, -0.35, 3], 0.12, th.neonA, 1.4, 5); g.bar([0, 0, 0.6], [0, 5.4, 0.2], 0.06, '#c9b06a', 0, 4); g.quad([0.02, 0.6, 0.5], [0.02, 1.6, -3], [0.02, 5.2, -1.6], [0.02, 5.2, 0.2], r.pick(['#ff7a9a', '#ffd36b', '#7ae0d8']), 0.3).quad([0, 1.6, -3], [0, 0.6, 0.5], [0, 5.2, 0.2], [0, 5.2, -1.6], '#ffb070', 0.3).pop(); }
