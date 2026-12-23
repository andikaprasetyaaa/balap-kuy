// Pembentuk bodi mobil dari kurva ukuran asli (milimeter). z = jarak dari bumper depan, y = tinggi, x = setengah lebar.
import { THREE } from '../gfx/common.js';
import { clamp, lerp, smoothstep } from '../../../shared/mathx.js';

// Interpolasi kubik monoton: mulus tanpa gelembung berlebih.
export function pchip(pts) {
  const n = pts.length, X = pts.map((p) => p[0]), Y = pts.map((p) => p[1]), d = [], m = [];
  if (n === 1) return () => Y[0];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i] || 1));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const a = X[i] - X[i - 1], b = X[i + 1] - X[i], w1 = 2 * b + a, w2 = b + 2 * a; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
  return (x) => {
    if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1];
    let i = 0; while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return Y[i] * (2 * t3 - 3 * t2 + 1) + h * m[i] * (t3 - 2 * t2 + t) + Y[i + 1] * (-2 * t3 + 3 * t2) + h * m[i + 1] * (t3 - t2);
  };
}

// ---------- tata letak atlas gambar (proporsi terhadap sisi tekstur) ----------
const S1 = 1 / 5450, S2 = 0.5 / 1140;
export const ATLAS = {
  side: (z, y) => [(z + 60) * S1, (1510 - y) * S1],
  top: (z, x) => [(z + 60) * S1, 0.2771 + (1100 - x) * S1 + 0.002],
  front: (x, y) => [(x + 40) * S2, 0.4905 + (1125 - y) * S2],
  rear: (x, y) => [0.5 + (x + 40) * S2, 0.4905 + (1125 - y) * S2],
  sw: (k) => [(k + 0.5) * 0.05, 0.975], S1, S2,
};
// Petak warna polos untuk aksesori.
export const SW = { paint: 0, black: 1, carbon: 2, chrome: 3, red: 4, gold: 5, dark: 6, white: 7, tail: 8, glass: 9, lamp: 10 };

export function profile(S) {
  const W2 = S.W / 2, nd = Math.max(...S.nose.map((p) => p[1])), td = Math.max(...S.tail.map((p) => p[1]));
  const C = pchip(S.top), sh = pchip(S.sh), pw = pchip(S.pw), wr = pchip(S.wr), wg = pchip(S.wg), sill = pchip(S.sill || [[0, 150], [S.fo, 165], [S.fo + S.wb, 175], [S.L, 215]]);
  const nose = pchip(S.nose), tail = pchip(S.tail), side = pchip(S.side || [[0, 0], [0.07, 14], [0.32, 30], [0.6, 26], [0.8, 8], [0.92, 20], [1, -22]]);
  return { S, W2, nd, td, C, sh, pw, wr, wg, sill, nose, tail, side, z0: nd, z1: S.L - td };
}

export function buildBody(S, q = 1) {
  const P = profile(S), { C, sh, pw, wr, wg, sill, nose, tail, side, z0, z1 } = P;
  const zmid = S.fo + S.wb / 2, [a, b] = S.cab, cr = S.crown ?? 48, lag = S.lag ?? 130, lagR = S.lagR ?? 110;
  const gap = q > 1.5 ? 62 : q >= 1 ? 110 : 230, J = q > 1.5 ? 13 : q >= 1 ? 9 : 6;
  // stasiun sepanjang mobil
  const zs = new Set([z0, z1]); for (const l of [S.top, S.sh]) for (const p of l) if (p[0] > z0 && p[0] < z1) zs.add(p[0]);
  for (const d of [30, 80, 150, 240]) { zs.add(z0 + d); zs.add(z1 - d); }
  let Z = [...zs].sort((x, y) => x - y); Z = Z.filter((z, i) => i === 0 || i === Z.length - 1 || z - Z[i - 1] > (q >= 1 ? 12 : 60)); if (Z[Z.length - 1] - Z[Z.length - 2] < 12) Z.splice(Z.length - 2, 1);
  const zz = []; Z.forEach((z, i) => { zz.push(z); if (i < Z.length - 1) { const n = Math.floor((Z[i + 1] - z) / gap); for (let k = 1; k <= n; k++) zz.push(lerp(z, Z[i + 1], k / (n + 1))); } });
  const bowF = S.bowF ?? 90, bowR = S.bowR ?? 60, cols = 9, hump = S.hump || (() => 0);
  const zm = lerp(a, b, 0.45);
  const Clag = (z) => { const s = z < zm ? lag * smoothstep(zm, a + 200, z) : -lagR * smoothstep(zm, b - 200, z); return C(z - s); };
  const pt = (z) => {
    const W = pw(z), ys = sh(z), c = C(z), k = smoothstep(a - 25, a + 45, z) * smoothstep(b + 25, b - 45, z), yg = ys + 12, R = wr(clamp(z, a, b)), G = Math.min(wg(clamp(z, a, b)), W - 24);
    const hood = (x) => ys + (c - ys) * (1 - Math.pow(Math.min(1, Math.abs(x / W)), S.hp ?? 2.5)) + hump(z, x, W);
    const e = Math.max(yg + 3, Clag(z) - cr), h = [0, 0.2, 0.4, 0.57, 0.66, 0.76, 0.87, 0.965, 1].map((f) => f * W);
    const cx = [0, 0.36 * R, 0.74 * R, R, R + 0.1 * (G - R) + 7, R + 0.56 * (G - R) + 10, G, W - 20, W], hh = e - yg;
    const cy = [c, c - 0.09 * cr * Math.min(1, (c - yg) / 120), c - 0.42 * Math.min(cr, c - e), e, e - 0.13 * hh, e - 0.56 * hh, yg, ys + 7, ys];
    const o = []; for (let i = 0; i < cols; i++) o.push([lerp(h[i], cx[i], k), lerp(hood(h[i]), cy[i], k)]);
    o[0][0] = 0; o[8] = [W, ys]; return o;
  };
  const wz = (z, x) => { const f = smoothstep(z0 + 620, z0, z), r = smoothstep(z1 - 520, z1, z), t = Math.abs(x) / P.W2; return z + bowF * t ** 2.4 * f - bowR * t ** 2.4 * r; };
  // --- kisi atas
  const top = zz.map((z) => pt(z).map(([x, y]) => [x, y, wz(z, x)]));
  // --- tepi keliling (setengah kanan): depan -> samping -> belakang
  const rim = []; for (let i = 0; i < cols; i++) rim.push(top[0][i]); for (let i = 1; i < top.length; i++) rim.push(top[i][8]); for (let i = cols - 2; i >= 0; i--) rim.push(top[top.length - 1][i]);
  const N = rim.map((p, i) => { if (i === 0) return [0, -1]; if (i === rim.length - 1) return [0, 1]; const u = rim[i - 1], v = rim[i + 1], dx = v[0] - u[0], dz = v[2] - u[2], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; });
  const flare = S.flare || [0, 0], axles = [S.fo, S.fo + S.wb], Ra = S.r + (S.gap ?? 42);
  const skirt = (i, v) => {
    const p = rim[i], [nx, nz] = N[i], wf = clamp((-nz - 0.22) / 0.55, 0, 1), wk = clamp((nz - 0.22) / 0.55, 0, 1), ws = 1 - wf - wk, yb = sill(p[2]);
    const y = lerp(p[1], yb, v); let s = side(v);
    axles.forEach((az, k) => { if (!flare[k]) return; const d = Math.hypot(p[2] - az, y - S.r) / Ra; s += flare[k] * smoothstep(1.62, 1.02, d) * smoothstep(0, 0.12, v); });
    const o = wf * nose(v) + wk * tail(v) + ws * s; return [Math.max(0, p[0] + nx * o * (p[0] < 1 ? 0 : 1)), y, p[2] + nz * o];
  };
  const vs = []; for (let j = 0; j <= J; j++) vs.push(j / J); if (q >= 1) { vs.splice(1, 0, 0.045); }
  const grid = rim.map((_, i) => { const c = vs.map((v) => skirt(i, v)); const e = c[c.length - 1], [nx, nz] = N[i]; c.push([Math.max(0, e[0] - nx * 170), e[1] + 14, e[2] - nz * 170]); return c; });

  // --- kumpulkan segi empat setengah badan
  const quads = [];
  for (let i = 0; i < top.length - 1; i++) for (let j = 0; j < cols - 1; j++) { const zc = (zz[i] + zz[i + 1]) / 2, cab = zc > a + 20 && zc < b - 20; quads.push([top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j], 't', false, cab && j < 6 ? (j < 3 ? 't' : j === 3 ? 'p' : 's') : 0]); }
  for (let i = 0; i < grid.length - 1; i++) for (let j = 0; j < grid[0].length - 1; j++) quads.push([grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j], 'k', j === grid[0].length - 2, 0, (N[i][1] + N[i + 1][1]) / 2]);
  // lantai
  const lo = grid[0].length - 1; for (let i = cols; i < cols + top.length - 2; i++) { const p = grid[i][lo], r = grid[i + 1][lo]; quads.push([p, [0, p[1], p[2]], [0, r[1], r[2]], r, 'k', true]); }

  // --- normal halus otomatis: sudut tajam tetap tajam
  const key = (p) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)},${Math.round(p[2] * 2)}`, map = new Map();
  for (const f of quads) {
    const [p, r, s, t] = f, ux = s[0] - p[0], uy = s[1] - p[1], uz = s[2] - p[2], vx = t[0] - r[0], vy = t[1] - r[1], vz = t[2] - r[2];
    let nx = uz * vy - uy * vz, ny = ux * vz - uz * vx, nz = uy * vx - ux * vy; const l = Math.hypot(nx, ny, nz); f.A = l; if (l < 1e-6) { f.n = null; continue; } f.n = [nx / l, ny / l, nz / l];
    for (let k = 0; k < 4; k++) { const c = f[k], u = key(c); (map.get(u) || map.set(u, []).get(u)).push(f); if (c[0] < 0.5) map.get(u).push({ n: [-f.n[0], f.n[1], f.n[2]], A: f.A }); }
  }
  const cosA = Math.cos(((S.crease ?? 36) * Math.PI) / 180);
  const nrm = (f, p) => { let x = 0, y = 0, z = 0; for (const g of map.get(key(p)) || []) { if (g.n[0] * f.n[0] + g.n[1] * f.n[1] + g.n[2] * f.n[2] < cosA) continue; x += g.n[0] * g.A; y += g.n[1] * g.A; z += g.n[2] * g.A; } const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

  const out = new Out(zmid);
  // busur roda: poligon cembung yang dipotong dari sisi bodi
  const arcs = axles.map((az) => { const o = []; for (let k = 0; k < 28; k++) { const t = (k / 28) * 6.28319; o.push([az + Math.cos(t) * Ra, S.r + (S.archUp ?? 6) + Math.sin(t) * Ra]); } return o; });
  for (const f of quads) {
    if (!f.n) continue;
    const m = f.n, under = f[5], part = under ? 'u' : f[6] ? f[6] : f[4] === 't' ? (Math.abs(m[0]) > 0.6 ? 's' : m[2] < -0.3 && f[2][2] < S.fo - 40 && f[1][0] > P.W2 * 0.42 ? 'f' : 't') : Math.abs(f[7] ?? 0) > (S.wrap ?? 0.6) && (f[0][2] < S.fo - 100 || f[0][2] > S.L - 700) ? (f[0][2] < S.L / 2 ? 'f' : 'r') : 's';
    let polys = [[0, 1, 2, 3].map((k) => { const p = f[k], n = nrm(f, p); return [p[0], p[1], p[2], n[0], n[1], n[2]]; })];
    if (f[4] === 'k' && f[0][0] > P.W2 * 0.5) for (const A of arcs) { const zc = (f[0][2] + f[2][2]) / 2; if (Math.abs(zc - (A[0][0] - Ra)) > Ra + 260) continue; const nx = []; for (const p of polys) nx.push(...cutOut(p, A)); polys = nx; }
    for (const p of polys) out.poly(p, part === 'p' ? 's' : part, part === 'p' ? (S.pillar ?? SW.paint) : undefined);
  }
  // bibir busur + rongga roda
  const sideX = (z, y) => { let i = cols; while (i < cols + top.length - 3 && rim[i + 1][2] < z) i++; const t = clamp((z - rim[i][2]) / (rim[i + 1][2] - rim[i][2] || 1), 0, 1), f = (k) => { const v = clamp((rim[k][1] - y) / (rim[k][1] - sill(rim[k][2])), 0, 1); return skirt(k, v)[0]; }; return lerp(f(i), f(i + 1), t); };
  P.sideX = sideX; P.zmid = zmid;
  if (q >= 1) axles.forEach((az) => {
    const cy = S.r + (S.archUp ?? 6), yb = sill(az) - 4, n = 22, t0 = Math.asin(clamp((yb - cy) / Ra, -1, 1)); let pv = null;
    for (let k = 0; k <= n; k++) {
      const t = lerp(t0, Math.PI - t0, k / n), z = az + Math.cos(t) * Ra, y = cy + Math.sin(t) * Ra, x = sideX(z, y), nn = [0, -Math.sin(t), -Math.cos(t)], c = [[x + 3, y, z], [x - 46, y, z], [x - 60, y + 10 * Math.sin(t), z + 10 * Math.cos(t)], [x - 380, y + 10 * Math.sin(t), z + 10 * Math.cos(t)]];
      if (pv) { out.sw([pv.c[0], c[0], c[1], pv.c[1]], [pv.nn, nn, nn, pv.nn], S.lipBlack ? SW.black : SW.paint); out.sw([pv.c[2], c[2], c[3], pv.c[3]], [pv.nn, nn, nn, pv.nn], SW.dark); const ce = [x - 380, cy, az]; out.sw([pv.c[3], c[3], ce, ce], [[1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]], SW.dark); }
      pv = { c, nn };
    }
  });
  P.rim = rim; P.N = N; P.skirt = skirt; P.sill = sill; P.cols = cols; P.nt = top.length; P.pt = pt; P.wz = wz;
  return { P, out };
}

// Memotong keluar bagian di dalam poligon cembung A (koordinat z,y).
function cutOut(poly, A) {
  const res = []; let rem = poly; const n = A.length;
  for (let i = 0; i < n && rem.length > 2; i++) {
    const [ax, ay] = A[i], [bx, by] = A[(i + 1) % n], ex = bx - ax, ey = by - ay; // sisi dalam = kiri
    const d = rem.map((p) => ex * (p[1] - ay) - ey * (p[2] - ax)), ins = [], outs = [];
    for (let k = 0; k < rem.length; k++) {
      const p = rem[k], q = rem[(k + 1) % rem.length], u = d[k], v = d[(k + 1) % rem.length];
      if (u >= 0) ins.push(p); if (u <= 0) outs.push(p);
      if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v), m = p.map((c, j) => c + (q[j] - c) * t); ins.push(m); outs.push(m); }
    }
    if (outs.length > 2) res.push(outs); rem = ins;
  }
  return res;
}

// Penampung segitiga; otomatis mencerminkan sisi kanan ke kiri.
export class Out {
  constructor(zmid) { this.zm = zmid; this.v = []; this.ix = []; this.h = new Map(); this.mirror = true; }
  vert(x, y, z, nx, ny, nz, u, v, e = 0) {
    const k = `${(x * 4) | 0},${(y * 4) | 0},${(z * 4) | 0},${(nx * 40) | 0},${(ny * 40) | 0},${(nz * 40) | 0},${(u * 4096) | 0},${(v * 4096) | 0}`; let i = this.h.get(k);
    if (i === undefined) { i = this.v.length / 9; this.v.push(x / 1000, y / 1000, (this.zm - z) / 1000, nx, ny, -nz, u, 1 - v, e); this.h.set(k, i); } return i;
  }
  uv(p, part) { const x = Math.abs(p[0]); return part === 's' ? ATLAS.side(p[2], p[1]) : part === 't' ? ATLAS.top(p[2], x) : part === 'f' ? ATLAS.front(x, p[1]) : part === 'r' ? ATLAS.rear(x, p[1]) : ATLAS.sw(SW.dark); }
  poly(p, part, sw) {
    for (const s of this.mirror ? [1, -1] : [1]) {
      const id = p.map((q) => { const [u, v] = sw === undefined ? this.uv(q, part) : ATLAS.sw(sw); return this.vert(q[0] * s, q[1], q[2], q[3] * s, q[4], q[5], u, v); });
      // ruang bodi (x,y,-z) membalik arah putaran, jadi urutannya disesuaikan dengan normal
      for (let k = 1; k < id.length - 1; k++) { const a = p[0], b = p[k], c = p[k + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], d = (uy * vz - uz * vy) * a[3] + (uz * vx - ux * vz) * a[4] + (ux * vy - uy * vx) * a[5]; if (id[0] === id[k] || id[k] === id[k + 1] || id[0] === id[k + 1]) continue; if (d * s < 0) this.ix.push(id[0], id[k], id[k + 1]); else this.ix.push(id[0], id[k + 1], id[k]); }
    }
  }
  sw(p, n, k) { this.poly(p.map((q, i) => [...q, ...n[i]]), 's', k); }
  flat(p, k) { const [a, b, c, e] = p, ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = e[0] - b[0], vy = e[1] - b[1], vz = e[2] - b[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n) || 1; if (l < 1e-3) return; n = n.map((v) => v / l); this.sw(p, p.map(() => n), k); }
  // Kotak dengan pusat (x,y,z), ukuran penuh (w,h,d); fungsi m opsional membengkokkan titik.
  box(x, y, z, w, h, d, k, m = (p) => p) {
    const c = (i, j, l) => m([x + (i * w) / 2, y + (j * h) / 2, z + (l * d) / 2]);
    for (const f of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]) this.flat(f.map((q) => c(...q)), k);
  }
  // Bola pipih (spion, dsb).
  blob(x, y, z, rx, ry, rz, k, e = 2.6, seg = 10, rows = 6) {
    const f = (v) => Math.sign(v) * Math.abs(v) ** (2 / e), P = (i, j) => { const a = (i / seg) * 6.28319, b = (j / rows - 0.5) * Math.PI, cx = f(Math.cos(b)) * f(Math.sin(a)), cy = f(Math.sin(b)), cz = f(Math.cos(b)) * f(Math.cos(a)); const n = [Math.sign(cx) * Math.abs(cx) ** (e - 1) / rx, Math.sign(cy) * Math.abs(cy) ** (e - 1) / ry, Math.sign(cz) * Math.abs(cz) ** (e - 1) / rz], l = Math.hypot(...n) || 1; return [x + cx * rx, y + cy * ry, z + cz * rz, n[0] / l, n[1] / l, n[2] / l]; };
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) this.poly([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], 's', k);
  }
  // Tabung searah z (knalpot).
  tube(x, y, z, r, len, k, kin = SW.dark, seg = 14, ry = r) {
    (this.pipes ??= []).push([x / 1000, y / 1000, (this.zm - z) / 1000, this.mirror]);
    const p = (i, R, z2, s) => { const a = (i / seg) * 6.28319, c = Math.cos(a), t = Math.sin(a); return [x + c * R * r, y + t * R * ry, z2, c * s, t * s, 0]; };
    for (let i = 0; i < seg; i++) { this.poly([p(i, 1, z - len, 1), p(i + 1, 1, z - len, 1), p(i + 1, 1, z, 1), p(i, 1, z, 1)], 's', k); this.poly([p(i, 1, z, 0), p(i + 1, 1, z, 0), p(i + 1, 0.86, z, 0), p(i, 0.86, z, 0)].map((q) => [q[0], q[1], q[2], 0, 0, 1]), 's', k); this.poly([p(i, 0.86, z, -1), p(i + 1, 0.86, z, -1), p(i + 1, 0.8, z - 70, -1), p(i, 0.8, z - 70, -1)], 's', kin); this.poly([p(i, 0.8, z - 70, 0), p(i + 1, 0.8, z - 70, 0), [x, y, z - 70, 0, 0, 1], [x, y, z - 70, 0, 0, 1]].map((q) => [q[0], q[1], q[2], 0, 0, 1]), 's', kin); }
  }
  geometry() {
    const n = this.v.length / 9, p = new Float32Array(n * 3), m = new Float32Array(n * 3), u = new Float32Array(n * 2), e = new Float32Array(n);
    for (let i = 0; i < n; i++) { const o = i * 9; p.set(this.v.slice(o, o + 3), i * 3); m.set(this.v.slice(o + 3, o + 6), i * 3); u.set(this.v.slice(o + 6, o + 8), i * 2); e[i] = this.v[o + 8]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1)); g.computeBoundingSphere(); return g;
  }
}
