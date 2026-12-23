// Menghitung rupa satu titik permukaan: normal, warna, kekasaran, logam, pancaran, bayangan celah. Dipakai pratinjau & pemanggangan.
import { grad, winner, side, clamp } from './sdf.mjs';
const { sqrt, abs, min } = Math;
const AO = [[0.004, 0.24], [0.012, 0.3], [0.028, 0.34], [0.05, 0.36]];
export function rupa(K, L, x, y, z, out = {}, fine = 1) {
  const g = grad(L, x, y, z, 0.0006); const d0 = L.w(x, y, z), op = winner(); if (!op) return null; const sd = op.sym ? (x < 0 ? -1 : 1) : side; const s = { x, y, z, nx: g[0], ny: g[1], nz: g[2], u: 0, v: 0, th: 0, side: sd, lap: 0, ao: 1, op }; let m = op.m; if (typeof m === 'function') m = m(x, y, z, s);
  const h = 0.0038; s.lap = (L.d(x + h, y, z) + L.d(x - h, y, z) + L.d(x, y + h, z) + L.d(x, y - h, z) + L.d(x, y, z + h) + L.d(x, y, z - h) - 6 * d0) / (h * h);
  let occ = 0; for (const [t, w] of AO) { const d = K.dao(x + g[0] * t, y + g[1] * t, z + g[2] * t); occ += w * clamp(1 - d / t); } s.ao = clamp(1 - occ);
  const uv = op.uv && ((X, Y, Z) => op.uv(op.sym ? abs(X) : X, Y, Z)); if (uv) { const q = uv(x, y, z); s.u = q[0]; s.v = q[1]; s.w = q[2]; }
  let nx = g[0], ny = g[1], nz = g[2]; const H = m.h; if (H && fine) { const e = 0.00035, hh = (X, Y, Z) => { if (!uv) return H(X, Y, Z, 0, 0, sd); const q = uv(X, Y, Z); return H(X, Y, Z, q[0], q[1], q[2], sd); }; const a = hh(x, y, z), hx = (hh(x + e, y, z) - a) / e, hy = (hh(x, y + e, z) - a) / e, hz = (hh(x, y, z + e) - a) / e, q = hx * nx + hy * ny + hz * nz; nx -= hx - q * g[0]; ny -= hy - q * g[1]; nz -= hz - q * g[2]; const l = 1 / sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; }
  out.r = m.c[0]; out.g = m.c[1]; out.b = m.c[2]; out.ro = m.ro; out.me = m.me; out.em = m.em; m.f?.(out, s); out.r = clamp(out.r); out.g = clamp(out.g); out.b = clamp(out.b); out.nx = nx; out.ny = ny; out.nz = nz; out.ao = s.ao; out.gx = g[0]; out.gy = g[1]; out.gz = g[2]; out.sk = m.sk || 0; out.op = op; void min; return out;
}
