// Membangun data sirkuit dari definisi titik sudut (poligon dengan sudut membulat).
// Tidak bergantung pada Three.js, jadi bisa dipakai server untuk menghitung lap, item, dan bot.
import { clamp, lerp, mod, smoothstep, wrapPi } from './mathx.js';

const STEP = 2; // jarak antar sampel, meter

function pchipPeriodic(knots, len) {
  // Interpolasi kubik monoton (tidak melewati nilai simpul) dan menyambung di ujung.
  const n = knots.length;
  const h = [], d = [], m = [];
  for (let i = 0; i < n; i++) {
    const a = knots[i], b = knots[(i + 1) % n];
    h[i] = i === n - 1 ? b.s + len - a.s : b.s - a.s;
    d[i] = (b.v - a.v) / h[i];
  }
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n;
    if (d[p] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[p], w2 = h[i] + 2 * h[p];
      m[i] = (w1 + w2) / (w1 / d[p] + w2 / d[i]);
    }
  }
  return (s) => {
    s = mod(s - knots[0].s, len) + knots[0].s;
    let i = 0;
    while (i < n - 1 && knots[i + 1].s <= s) i++;
    const t = (s - knots[i].s) / h[i];
    const a = knots[i].v, b = knots[(i + 1) % n].v;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h[i] * m[i]
      + (-2 * t3 + 3 * t2) * b + (t3 - t2) * h[i] * m[(i + 1) % n];
  };
}

function smoothArr(a, iters, w = 0.5) {
  const n = a.length;
  let src = a, dst = new Float64Array(n);
  for (let k = 0; k < iters; k++) {
    for (let i = 0; i < n; i++) {
      const p = src[i ? i - 1 : n - 1], q = src[i === n - 1 ? 0 : i + 1];
      dst[i] = src[i] * (1 - w) + (p + q) * 0.5 * w;
    }
    [src, dst] = [dst, src];
  }
  return src;
}

export function buildTrack(def) {
  const P = def.path, np = P.length;
  const warn = [];
  const seg = [];
  for (let i = 0; i < np; i++) {
    const a = P[(i + np - 1) % np], b = P[i], c = P[(i + 1) % np];
    let ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
    const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    ux /= lu; uz /= lu; vx /= lv; vz /= lv;
    const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz);
    seg.push({ x: b[0], z: b[1], R: b[2], y: b[3], w: b[4], ux, uz, vx, vz, turn, lu, lv, t: Math.abs(turn) < 1e-3 ? 0 : b[2] * Math.tan(Math.abs(turn) / 2) });
  }
  for (let i = 0; i < np; i++) {
    const a = seg[i], b = seg[(i + 1) % np];
    if (a.t + b.t > a.lv - 0.5) {
      const f = (a.lv - 0.5) / (a.t + b.t);
      warn.push(`sudut ${i}-${(i + 1) % np}: radius diperkecil x${f.toFixed(2)}`);
      a.t *= f; b.t *= f;
      a.R = a.t / Math.tan(Math.abs(a.turn) / 2); b.R = b.t / Math.tan(Math.abs(b.turn) / 2);
    }
  }
  // Rangkaian titik rapat: busur lalu garis lurus.
  const X = [], Z = [], D = [];
  let dist = 0;
  const push = (x, z) => {
    if (X.length) dist += Math.hypot(x - X[X.length - 1], z - Z[Z.length - 1]);
    X.push(x); Z.push(z); D.push(dist);
  };
  const ky = [], kw = [];
  for (let i = 0; i < np; i++) {
    const s = seg[i], nx = seg[(i + 1) % np];
    const ax = s.x - s.ux * s.t, az = s.z - s.uz * s.t;
    const before = dist;
    if (s.t > 0) {
      const sg = Math.sign(s.turn);
      const cx = ax - s.uz * sg * s.R, cz = az + s.ux * sg * s.R;
      const steps = Math.max(4, Math.ceil(Math.abs(s.turn) * s.R / 0.5));
      const a0 = Math.atan2(az - cz, ax - cx);
      for (let k = 0; k <= steps; k++) {
        const a = a0 + s.turn * (k / steps);
        push(cx + Math.cos(a) * s.R, cz + Math.sin(a) * s.R);
      }
    } else push(s.x, s.z);
    const mid = i === 0 ? dist / 2 : (before + dist) / 2;
    ky.push({ s: mid, v: s.y }); kw.push({ s: mid, v: s.w });
    const bx = X[X.length - 1], bz = Z[Z.length - 1];
    const ex = nx.x - nx.ux * nx.t, ez = nx.z - nx.uz * nx.t;
    const L = Math.hypot(ex - bx, ez - bz), k2 = Math.max(1, Math.ceil(L / 0.5));
    for (let k = 1; k < k2; k++) push(lerp(bx, ex, k / k2), lerp(bz, ez, k / k2));
    if (i === np - 1) push(X[0], Z[0]);
  }
  const rawLen = dist;
  const fy = pchipPeriodic(ky, rawLen), fw = pchipPeriodic(kw, rawLen);
  const n = Math.round(rawLen / STEP);
  let x = new Float64Array(n), z = new Float64Array(n), y = new Float64Array(n), w = new Float64Array(n);
  const s0 = (def.start || 0) * rawLen;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = mod((i / n) * rawLen + s0, rawLen);
    if (s < D[j]) j = 0;
    while (j < D.length - 2 && D[j + 1] < s) j++;
    const t = (s - D[j]) / Math.max(1e-9, D[j + 1] - D[j]);
    x[i] = lerp(X[j], X[j + 1], t); z[i] = lerp(Z[j], Z[j + 1], t);
    y[i] = fy(s); w[i] = fw(s);
  }
  x = smoothArr(x, 14); z = smoothArr(z, 14); y = smoothArr(y, 40); w = smoothArr(w, 30);

  let len = 0;
  for (let i = 0; i < n; i++) len += Math.hypot(x[(i + 1) % n] - x[i], z[(i + 1) % n] - z[i]);
  const ds = len / n;
  const at = (f) => mod(Math.round(f * n), n);

  // Tanjakan lompat: naik halus lalu putus mendadak.
  for (const r of def.ramps || []) {
    const e = at(r.at), m = Math.round(r.len / ds);
    for (let k = 0; k <= m; k++) y[mod(e - m + k, n)] += r.h * smoothstep(0, 1, k / m) ** 0.9;
  }

  const F = () => new Float32Array(n);
  const tx = F(), tz = F(), rx = F(), rz = F(), hw = F(), k = F(), slope = F(), lim = F(), hd = F();
  for (let i = 0; i < n; i++) {
    const a = mod(i - 1, n), b = (i + 1) % n;
    let dx = x[b] - x[a], dz = z[b] - z[a];
    const l = Math.hypot(dx, dz);
    dx /= l; dz /= l;
    tx[i] = dx; tz[i] = dz; rx[i] = -dz; rz[i] = dx;
    hd[i] = Math.atan2(dx, dz);
    hw[i] = w[i] / 2;
    slope[i] = (y[b] - y[a]) / (2 * ds);
    lim[i] = hw[i] + (def.shoulder ?? 1.2) - 0.98;
  }
  let kk = new Float64Array(n);
  for (let i = 0; i < n; i++) kk[i] = wrapPi(hd[(i + 1) % n] - hd[mod(i - 1, n)]) / (2 * ds);
  kk = smoothArr(kk, 4);
  let bk = new Float64Array(n);
  const bf = def.bankFactor ?? 3.2, bm = def.bankMax ?? 0.09;
  for (let i = 0; i < n; i++) { k[i] = kk[i]; bk[i] = clamp(kk[i] * bf, -bm, bm); }
  bk = smoothArr(bk, 24);
  const bank = Float32Array.from(bk);

  const T = {
    def, id: def.id, n, ds, len, warn, at,
    x: Float32Array.from(x), y: Float32Array.from(y), z: Float32Array.from(z),
    tx, tz, rx, rz, hw, k, slope, bank, lim, hd,
    shoulder: def.shoulder ?? 1.2, grip: def.grip ?? 1,
  };
  const inR = (rs) => {
    const m = new Uint8Array(n);
    for (const [a, b] of rs || []) for (let i = at(a), e = at(b), c = 0; c <= mod(e - i, n); c++) m[(i + c) % n] = 1;
    return m;
  };
  T.tunnel = inR(def.tunnels);
  T.bridge = inR(def.bridges);
  T.boxes = [];
  for (const f of def.boxes || []) {
    const i = at(f), h = hw[i], cnt = h > 8 ? 5 : 4;
    for (let c = 0; c < cnt; c++) {
      const lat = lerp(-h * 0.72, h * 0.72, c / (cnt - 1));
      T.boxes.push({ i, s: i * ds, lat, ...T_point(T, i, lat) });
    }
  }
  T.pads = (def.pads || []).map(([f, l]) => {
    const i = at(f), lat = l * hw[i];
    return { i, s: i * ds, lat, hd: hd[i], ...T_point(T, i, lat) };
  });
  racingLine(T);
  buildGrid(T);
  return T;
}

function T_point(T, i, lat) {
  return { x: T.x[i] + T.rx[i] * lat, z: T.z[i] + T.rz[i] * lat, y: T.y[i] + T.bank[i] * lat };
}
export const trackPoint = T_point;

// Posisi & arah pada jarak s (meter dari garis start) dengan geseran lateral.
export function pointAt(T, s, lat, out = {}) {
  const f = mod(s, T.len) / T.ds, i = Math.floor(f) % T.n, j = (i + 1) % T.n, t = f - Math.floor(f);
  const rx = lerp(T.rx[i], T.rx[j], t), rz = lerp(T.rz[i], T.rz[j], t);
  out.x = lerp(T.x[i], T.x[j], t) + rx * lat;
  out.z = lerp(T.z[i], T.z[j], t) + rz * lat;
  out.y = lerp(T.y[i], T.y[j], t) + lerp(T.bank[i], T.bank[j], t) * lat;
  out.hd = T.hd[i] + wrapPi(T.hd[j] - T.hd[i]) * t;
  out.i = i;
  return out;
}

// Mencari posisi mobil relatif terhadap sirkuit. hint = indeks terakhir (-1 untuk pencarian penuh).
export function locate(T, x, z, hint, out = {}, y = null) {
  const n = T.n;
  let best = -1, bd = Infinity;
  if (hint >= 0) {
    for (let k = -10; k <= 26; k++) {
      const i = mod(hint + k, n);
      const dx = x - T.x[i], dz = z - T.z[i], d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
  }
  if (hint < 0 || bd > 3600) {
    bd = Infinity;
    for (let i = 0; i < n; i += 2) {
      const dx = x - T.x[i], dz = z - T.z[i];
      let d = dx * dx + dz * dz;
      if (y !== null) d += (y - T.y[i]) ** 2 * 4;
      if (d < bd) { bd = d; best = i; }
    }
  }
  let i = best;
  let a = (x - T.x[i]) * T.tx[i] + (z - T.z[i]) * T.tz[i];
  if (a < 0) { i = mod(i - 1, n); a = (x - T.x[i]) * T.tx[i] + (z - T.z[i]) * T.tz[i]; }
  const t = clamp(a / T.ds, 0, 1), j = (i + 1) % n;
  const cx = lerp(T.x[i], T.x[j], t), cz = lerp(T.z[i], T.z[j], t);
  const rx = lerp(T.rx[i], T.rx[j], t), rz = lerp(T.rz[i], T.rz[j], t);
  out.i = i; out.t = t;
  out.s = (i + t) * T.ds;
  out.lat = (x - cx) * rx + (z - cz) * rz;
  out.rx = rx; out.rz = rz;
  out.lim = lerp(T.lim[i], T.lim[j], t);
  out.bank = lerp(T.bank[i], T.bank[j], t);
  out.slope = lerp(T.slope[i], T.slope[j], t);
  out.y = lerp(T.y[i], T.y[j], t) + out.bank * out.lat;
  out.hd = T.hd[i] + wrapPi(T.hd[j] - T.hd[i]) * t;
  return out;
}

// Garis balap: menarik "karet" di dalam lebar jalan supaya lengkungnya sekecil mungkin.
function racingLine(T) {
  const n = T.n;
  let o = new Float64Array(n), q = new Float64Array(n);
  for (const m of [16, 8, 4]) {
    for (let it = 0; it < 220; it++) {
      for (let i = 0; i < n; i++) {
        const a = mod(i - m, n), b = (i + m) % n;
        const ax = T.x[a] + T.rx[a] * o[a], az = T.z[a] + T.rz[a] * o[a];
        const bx = T.x[b] + T.rx[b] * o[b], bz = T.z[b] + T.rz[b] * o[b];
        const mx = (ax + bx) / 2 - T.x[i], mz = (az + bz) / 2 - T.z[i];
        const L = Math.max(0.5, T.lim[i] - 1.7);
        q[i] = lerp(o[i], clamp(mx * T.rx[i] + mz * T.rz[i], -L, L), 0.7);
      }
      [o, q] = [q, o];
    }
  }
  T.line = Float32Array.from(smoothArr(o, 6));
  const kap = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const m = 3, a = mod(i - m, n), b = (i + m) % n;
    const p = (q) => [T.x[q] + T.rx[q] * T.line[q], T.z[q] + T.rz[q] * T.line[q]];
    const A = p(a), B = p(i), C = p(b);
    const h1 = Math.atan2(B[0] - A[0], B[1] - A[1]), h2 = Math.atan2(C[0] - B[0], C[1] - B[1]);
    kap[i] = wrapPi(h2 - h1) / ((Math.hypot(B[0] - A[0], B[1] - A[1]) + Math.hypot(C[0] - B[0], C[1] - B[1])) / 2);
  }
  T.lineK = Float32Array.from(smoothArr(kap, 5));
}

// Kecepatan aman di setiap titik garis balap untuk kemampuan mobil tertentu.
export function speedProfile(T, aLat, aBrake, vMax) {
  const n = T.n, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = Math.min(vMax, Math.sqrt(aLat / Math.max(1e-4, Math.abs(T.lineK[i]))));
  for (let pass = 0; pass < 2; pass++)
    for (let i = n - 1; i >= 0; i--) {
      const j = (i + 1) % n;
      v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * aBrake * T.ds));
    }
  return v;
}

function buildGrid(T) {
  T.grid = [];
  for (let g = 0; g < 10; g++) {
    const i = mod(-Math.round((9 + g * 6.2) / T.ds), T.n);
    const lat = (g % 2 ? 1 : -1) * T.hw[i] * 0.36;
    T.grid.push({ i, lat, hd: T.hd[i], back: 9 + g * 6.2, ...T_point(T, i, lat) });
  }
}
