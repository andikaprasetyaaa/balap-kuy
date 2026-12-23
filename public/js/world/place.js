// Membantu menaruh benda tanpa menutupi jalan atau saling bertumpuk.
import { mod } from '../../../shared/mathx.js';

export class Place {
  constructor(T) {
    this.T = T; this.cell = 24; this.h = new Map(); this.occ = new Set(); this.u = 3;
    for (let i = 0; i < T.n; i++) {
      const k = this.key(T.x[i], T.z[i]);
      if (!this.h.has(k)) this.h.set(k, []);
      this.h.get(k).push(i);
    }
  }
  key(x, z) { return Math.floor(x / this.cell) * 73856093 ^ Math.floor(z / this.cell) * 19349663; }
  // Sampel jalan terdekat dari sebuah titik. R = radius pencarian.
  near(x, z, R = 60) {
    const T = this.T, c = this.cell, n = Math.ceil(R / c); let best = -1, bd = R * R;
    const seen = new Set();
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const k = this.key(x + a * c, z + b * c); if (seen.has(k)) continue; seen.add(k);
      const l = this.h.get(k); if (!l) continue;
      for (const i of l) { const d = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    }
    if (best < 0) return null;
    const d = Math.sqrt(bd);
    return { i: best, d, edge: d - T.hw[best] - T.shoulder };
  }
  // Jarak ke tepi jalan terdekat (besar kalau jauh).
  edge(x, z, R = 60) { return this.near(x, z, R)?.edge ?? R; }
  // Memesan persegi berputar; false kalau bentrok dengan jalan atau bangunan lain.
  rect(x, z, w, d, ry, gap = 1.5, minEdge = 1) {
    const s = Math.sin(ry), c = Math.cos(ry), u = this.u, cells = [];
    const hw = w / 2 + gap / 2, hd = d / 2 + gap / 2, na = Math.max(1, Math.ceil((hw * 2) / u)), nb = Math.max(1, Math.ceil((hd * 2) / u));
    for (let a = 0; a <= na; a++) for (let b = 0; b <= nb; b++) {
      const lx = -hw + (a / na) * hw * 2, lz = -hd + (b / nb) * hd * 2, X = x + lx * c + lz * s, Z = z - lx * s + lz * c;
      if (a === 0 || b === 0 || a === na || b === nb || (a + b) % 3 === 0) if (this.edge(X, Z, 30) < minEdge) return false;
      const k = Math.floor(X / u) + ',' + Math.floor(Z / u);
      if (this.occ.has(k)) return false;
      cells.push(k);
    }
    for (const k of cells) this.occ.add(k);
    return true;
  }
  circle(x, z, r, minEdge = 1) {
    if (this.edge(x, z, r + 40) < r + minEdge) return false;
    const u = this.u, n = Math.ceil(r / u);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (a * a + b * b <= n * n && this.occ.has(Math.floor(x / u + a) + ',' + Math.floor(z / u + b))) return false;
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (a * a + b * b <= n * n) this.occ.add(Math.floor(x / u + a) + ',' + Math.floor(z / u + b));
    return true;
  }
  side(i, lat) { const T = this.T; i = mod(i, T.n); return { x: T.x[i] + T.rx[i] * lat, z: T.z[i] + T.rz[i] * lat, y: T.y[i], hd: T.hd[i] }; }
}
