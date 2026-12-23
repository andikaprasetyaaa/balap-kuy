// Kawah Bromo: lautan pasir vulkanik, kawah menyala berasap, pura gelap berlampu neon, dan retakan lava.
import { Terrain, terrainMaterial, makeRocks, scatter } from './terrain.js';
import { makePlume } from './parts.js';
import { gate, meru, inside } from './a_bali.js';
import { gunungan } from './a_jakarta.js';
import { fbm2, smoothstep } from '../../../shared/mathx.js';

const cone = (x, z, cx, cz, R, H, rim, dep, grooves) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), t = Math.max(0, 1 - d / R); let h = H * t ** 1.55 * (1 + 0.16 * Math.sin(a * grooves + fbm2(x * 0.02, z * 0.02) * 5) * smoothstep(0, 0.4, t) * smoothstep(1, 0.6, t)); if (d < rim) h -= dep * (1 - (d / rim) ** 2); return h; };

export function bromo(w) {
  const { T, th, geo: g, r, q, place } = w; const C = { x: 236, z: 236, R: 178, H: 104 }, B = { x: -430, z: 130, R: 300, H: 210 }, S = { x: 860, z: 620, R: 420, H: 260 };
  const base = (x, z) => { const n = fbm2(x * 0.006 + 1, z * 0.006 + 3), f = fbm2(x * 0.03, z * 0.03); return 1 + n * 10 + f * 2.2 + cone(x, z, C.x, C.z, C.R, C.H, 40, 44, 17) + cone(x, z, B.x, B.z, B.R, B.H, 0.01, 0, 23) + cone(x, z, S.x, S.z, S.R, S.H, 60, 50, 19) + Math.max(0, Math.hypot(x - 220, z - 240) - 760) * 0.34 * (0.5 + n); };
  const ter = (w.ter = new Terrain(w, { cell: 6.5, near: 90, pad: 1500, blend: 40, base, keep: 6 })); w.root.add(ter.mesh(terrainMaterial(w, 1, { a: '#8a6a55', b: '#4c3a34', r: '#5c4238' })));
  // kawah
  const cy = ter.at(C.x, C.z); w.root.add(makePlume({ x: C.x, y: cy + 4, z: C.z, r: 24, h: 330, n: Math.round(54 * q.part) + 14, hot: '#ff6a2a', cool: '#8a6a78', k: 1, speed: 0.035, drift: 160 })); w.glows.push({ x: C.x, y: cy + 46, z: C.z, s: 210, c: '#ff5a1a', k: 0.5 }, { x: C.x, y: cy + 16, z: C.z, s: 110, c: '#ff8a2a', k: 0.8 });
  g.setTrack(null).at(C.x, cy + 1.5, C.z).lathe([[22, 0], [0, 0]], 24, '#ff5a14', 5);
  const sy = ter.at(S.x, S.z); w.root.add(makePlume({ x: S.x, y: sy, z: S.z, r: 34, h: 300, n: 26, hot: '#c8786a', cool: '#a08088', k: 1, speed: 0.028, drift: 200 }));
  const rocks = []; scatter(w, 520 * q.dens, 5, 90, (x, z, e) => { rocks.push({ x, y: ter.at(x, z) - 0.25, z, s: r.range(0.35, 1.2) + (e > 20 ? r() ** 3 * 4 : 0), h: r.range(0.6, 1.5), r: r() * 6 }); }); w.root.add(makeRocks(rocks, w, '#5a463e'));
  for (const f of [0.09, 0.43, 0.72]) gate(w, T.at(f), '#4a3f3e', '#2e2828', f === 0.43 ? th.neonB : '#b03aff');
  const i0 = T.at(0.2), sd = inside(T, T.x[i0] + T.rx[i0] * 40, T.z[i0] + T.rz[i0] * 40) ? -1 : 1, p = place.side(i0, sd * 58); for (const [dx, dz, n] of [[0, 0, 9], [-20, 10, 5], [18, 14, 5], [4, -20, 3]]) meru(w, p.x + dx, p.z + dz, n, 1.15);
  // pilon neon & bendera di tepi lintasan pasir
  for (let i = 8, k = 0; i < T.n; i += 14, k++) for (const s of [-1, 1]) { const lat = s * (T.hw[i] + T.shoulder + 4.9), x = T.x[i] + T.rx[i] * lat, z = T.z[i] + T.rz[i] * lat, y = ter.at(x, z); if (place.edge(x, z, 20) < 3) continue; const c = s > 0 ? th.neonB : th.neonA; if (k % 3 === 0) { g.setTrack(null).at(x, y - 0.4, z, T.hd[i]).lathe([[0.5, 0], [0.34, 3.4], [0.02, 4.4]], 4, '#2e2828', 0, true).lathe([[0.39, 2.5], [0.36, 3.1]], 4, c, 3, true); w.glows.push({ x, y: y + 2.5, z, s: 5, c, k: 0.5 }); } else g.setTrack(null).at(x, y - 0.3, z).box(0.07, 1.6, 0.07, '#d8d2c8').quad([0, 1.1, 0], [0.8, 1.2, 0.05], [0.8, 1.55, 0.05], [0, 1.6, 0], c, 0.5).quad([0.8, 1.2, 0.05], [0, 1.1, 0], [0, 1.6, 0], [0.8, 1.55, 0.05], c, 0.5); }
  // lengkung neon di atas lompatan
  for (const p2 of T.def.ramps || []) arch(w, T.at(p2.at));
  gunungan(w, 430, 8, -190, 96, '#ff6a2a', '#19f0d0');
  for (let i = 40; i < T.n; i += 150) w.roadSign(i, r.chance(0.5) ? 1 : -1, 6.2, 4.2, 6.4, 2.4, r.pick(w.atlas.L), { mode: 2, turn: 0.7 });
}
function arch(w, i) { if (!(i >= 0)) return; const { T, geo: g, th } = w, W = T.hw[i] + T.shoulder + 1; let p = null; g.setTrack(T, i).at(0, 0, 0); for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI, l = Math.cos(a) * W, h = Math.sin(a) * 9.5, q = [T.x[i] + T.rx[i] * l, T.y[i] + h, T.z[i] + T.rz[i] * l]; if (p) { g.bar(p, q, 0.24, '#2e2828', 0, 6); g.bar([p[0] - T.tx[i] * 0.3, p[1], p[2] - T.tz[i] * 0.3], [q[0] - T.tx[i] * 0.3, q[1], q[2] - T.tz[i] * 0.3], 0.09, k % 2 ? th.neonA : th.neonB, 3.4, 5); } p = q; } }
