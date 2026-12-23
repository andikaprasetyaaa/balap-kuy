// Mesin pahat: bentuk dibuat dari fungsi jarak (SDF), lalu dijadikan jaring segitiga dan tekstur oleh panggang.mjs.
// Satuan meter. y ke atas, +z ke depan, +x = sisi kiri karakter.
const { abs, min, max, sqrt, floor, PI, sin, cos, atan2, pow, hypot } = Math;

// ---------- vektor ----------
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => hypot(a[0], a[1], a[2]), nrm = (a) => mul(a, 1 / (len(a) || 1)), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = k - abs(a - b); return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - (h * h) / (4 * k); };
export const smax = (a, b, k) => -smin(-a, -b, k);
// Kerangka lokal {o, X, Y, Z}. rot dalam derajat, urutan Y lalu X lalu Z.
export const rot = (rx = 0, ry = 0, rz = 0) => { const a = (rx * PI) / 180, b = (ry * PI) / 180, c = (rz * PI) / 180, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c); return { X: [cb * cc + sb * sa * sc, ca * sc, -sb * cc + cb * sa * sc], Y: [-cb * sc + sb * sa * cc, ca * cc, sb * sc + cb * sa * cc], Z: [sb * ca, -sa, cb * ca] }; };
export const frame = (o, y, z = [0, 0, 1]) => { const Y = nrm(y); let X = cross(Y, z); if (len(X) < 1e-4) X = cross(Y, [1, 0, 0]); X = nrm(X); return { o, X, Y, Z: cross(X, Y) }; };
// Kerangka anggota badan: Y sepanjang tulang, Z ke depan, X ke arah luar.
export const luar = (f) => ({ o: f.o, X: mul(f.X, -1), Y: f.Y, Z: f.Z });
export const cermin = (f) => ({ o: [-f.o[0], f.o[1], f.o[2]], X: [-f.X[0], f.X[1], f.X[2]], Y: [-f.Y[0], f.Y[1], f.Y[2]], Z: [-f.Z[0], f.Z[1], f.Z[2]] });
export const at = (f, x, y, z) => [f.o[0] + f.X[0] * x + f.Y[0] * y + f.Z[0] * z, f.o[1] + f.X[1] * x + f.Y[1] * y + f.Z[1] * z, f.o[2] + f.X[2] * x + f.Y[2] * y + f.Z[2] * z];
export const dir = (f, x, y, z) => sub(at(f, x, y, z), f.o);
export const world = (o = [0, 0, 0]) => ({ o, X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] });

// ---------- derau ----------
const PM = new Uint8Array(512); { let s = 77; const q = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [q[i], q[j]] = [q[j], q[i]]; } for (let i = 0; i < 512; i++) PM[i] = q[i & 255]; }
const gr = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); };
export function pn(x, y, z) { const X = floor(x), Y = floor(y), Z = floor(z), a = X & 255, b = Y & 255, c = Z & 255; x -= X; y -= Y; z -= Z; const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10); const A = PM[a] + b, AA = PM[A] + c, AB = PM[A + 1] + c, B = PM[a + 1] + b, BA = PM[B] + c, BB = PM[B + 1] + c; const l = (t, p, q) => p + t * (q - p); return l(w, l(v, l(u, gr(PM[AA], x, y, z), gr(PM[BA], x - 1, y, z)), l(u, gr(PM[AB], x, y - 1, z), gr(PM[BB], x - 1, y - 1, z))), l(v, l(u, gr(PM[AA + 1], x, y, z - 1), gr(PM[BA + 1], x - 1, y, z - 1)), l(u, gr(PM[AB + 1], x, y - 1, z - 1), gr(PM[BB + 1], x - 1, y - 1, z - 1)))); }
export const fbm = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * pn(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 11.3; a *= 0.5; } return s; };
export const ridge = (v) => 1 - abs(v);
export const h1 = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
export const rng = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
// Sel Voronoi: [jarak titik terdekat, jarak kedua, nilai acak sel]
export function cell(x, y, z) { const X = floor(x), Y = floor(y), Z = floor(z); let a = 9, b = 9, id = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const n = PM[(PM[(PM[(X + i) & 255] + Y + j) & 255] + Z + k) & 255], dx = X + i + PM[n] / 255 - x, dy = Y + j + PM[n + 1] / 255 - y, dz = Z + k + PM[n + 2] / 255 - z, d = dx * dx + dy * dy + dz * dz; if (d < a) { b = a; a = d; id = n / 255; } else if (d < b) b = d; } return [sqrt(a), sqrt(b), id]; }

// ---------- bentuk dasar: {f(x,y,z), c, r} ----------
const P = (f, c, r, uv) => ({ f, c, r, uv });
export const sph = (c, r) => { const [a, b, e] = c; return P((x, y, z) => { x -= a; y -= b; z -= e; return sqrt(x * x + y * y + z * z) - r; }, c, r); };
export const ell = (c, [a, b, e], R) => { const [u, v, w] = c, m = min(a, b, e), a2 = 1 / a, b2 = 1 / b, e2 = 1 / e; const g = (x, y, z) => { x *= a2; y *= b2; z *= e2; const k0 = sqrt(x * x + y * y + z * z); x *= a2; y *= b2; z *= e2; const k1 = sqrt(x * x + y * y + z * z); return k1 < 1e-6 ? -m : (k0 * (k0 - 1)) / k1; };
  if (!R) return P((x, y, z) => g(x - u, y - v, z - w), c, max(a, b, e)); const { X, Y, Z } = R; return P((x, y, z) => { x -= u; y -= v; z -= w; return g(x * X[0] + y * X[1] + z * X[2], x * Y[0] + y * Y[1] + z * Y[2], x * Z[0] + y * Z[1] + z * Z[2]); }, c, max(a, b, e)); };
// Kerucut bulat dari a ke b (jari-jari ra, rb). sq = [arah, faktor] memipihkan.
export const rc = (a, b, ra, rb = ra, sq) => {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz, rr = ra - rb, a2 = l2 - rr * rr, il = 1 / l2, sg = Math.sign(rr) * rr * rr; let S = null, sf = 1; if (sq) { S = nrm(sq[0]); sf = sq[1]; }
  const k = S ? 1 / sf - 1 : 0, q = S ? min(1, sf) : 1; const f = (x, y, z) => { x -= ax; y -= ay; z -= az; if (S) { const t = (x * S[0] + y * S[1] + z * S[2]) * k; x += S[0] * t; y += S[1] * t; z += S[2] * t; } const Y = x * bx + y * by + z * bz, Z = Y - l2, ux = x * l2 - bx * Y, uy = y * l2 - by * Y, uz = z * l2 - bz * Y, x2 = ux * ux + uy * uy + uz * uz, y2 = Y * Y * l2, z2 = Z * Z * l2, K = sg * x2; if (Math.sign(Z) * a2 * z2 > K) return (sqrt(x2 + z2) * il - rb) * q; if (Math.sign(Y) * a2 * y2 < K) return (sqrt(x2 + y2) * il - ra) * q; return ((sqrt(x2 * a2 * il) + Y * rr) * il - ra) * q; };
  return P(f, mul(add(a, b), 0.5), sqrt(l2) / 2 + max(ra, rb) * max(1, sf));
};
export const box = (c, [a, b, e], r = 0, R) => { const [u, v, w] = c, A = a - r, B = b - r, E = e - r, { X, Y, Z } = R || world(); return P((x, y, z) => { x -= u; y -= v; z -= w; const p = abs(x * X[0] + y * X[1] + z * X[2]) - A, q = abs(x * Y[0] + y * Y[1] + z * Y[2]) - B, s = abs(x * Z[0] + y * Z[1] + z * Z[2]) - E, i = p > 0 ? p : 0, j = q > 0 ? q : 0, k = s > 0 ? s : 0; return sqrt(i * i + j * j + k * k) + min(max(p, q, s), 0) - r; }, c, hypot(a, b, e), (x, y, z) => { x -= u; y -= v; z -= w; return [x * X[0] + y * X[1] + z * X[2], x * Y[0] + y * Y[1] + z * Y[2]]; }); };
// Tabung/kerucut terpancung a→b, jari-jari ra→rb, tepi membulat rd.
export const cyl = (a, b, ra, rb = ra, rd = 0) => { const h = len(sub(b, a)) / 2, [ox, oy, oz] = mix(a, b, 0.5), Y = nrm(sub(b, a)), H = h - rd, r1 = ra - rd, r2 = rb - rd, k2x = r2 - r1, k2y = 2 * H, kk = k2x * k2x + k2y * k2y; return P((x, y, z) => { x -= ox; y -= oy; z -= oz; const t = x * Y[0] + y * Y[1] + z * Y[2], q = sqrt(max(x * x + y * y + z * z - t * t, 0)); const cx = q - min(q, t < 0 ? r1 : r2), cy = abs(t) - H, s = clamp(((r2 - q) * k2x + (H - t) * k2y) / kk), dx = q - r2 + k2x * s, dy = t - H + k2y * s, sg = dx < 0 && cy < 0 ? -1 : 1; return sg * sqrt(min(cx * cx + cy * cy, dx * dx + dy * dy)) - rd; }, [ox, oy, oz], hypot(h, max(ra, rb))); };
// Torus dengan sumbu R.Y; e = lonjong [x, z].
export const tor = (c, R0, r, R, e) => { const [u, v, w] = c, { X, Y, Z } = R || world(), ex = e ? e[0] : 1, ez = e ? e[1] : 1, q = min(ex, ez, 1); return P((x, y, z) => { x -= u; y -= v; z -= w; const a = (x * X[0] + y * X[1] + z * X[2]) / ex, b = x * Y[0] + y * Y[1] + z * Y[2], d = (x * Z[0] + y * Z[1] + z * Z[2]) / ez, s = sqrt(a * a + d * d) - R0; return sqrt(s * s * q * q + b * b) - r; }, c, R0 * max(ex, ez, 1) + r); };
export const prism = (c, n, r, h, rd = 0, R) => { const [u, v, w] = c, { X, Y, Z } = R || world(), S = (2 * PI) / n, ap = (r - rd) * cos(PI / n); return P((x, y, z) => { x -= u; y -= v; z -= w; const a = x * X[0] + y * X[1] + z * X[2], b = abs(x * Y[0] + y * Y[1] + z * Y[2]) - h + rd, d = x * Z[0] + y * Z[1] + z * Z[2], L = sqrt(a * a + d * d); let t = atan2(d, a) + S * 50; t = t % S; const q = L * cos(t - S / 2) - ap; return sqrt(max(q, 0) ** 2 + max(b, 0) ** 2) + min(max(q, b), 0) - rd; }, c, hypot(r, h)); };
export const half = (p, n) => { const [a, b, c] = nrm(n), d = a * p[0] + b * p[1] + c * p[2]; return P((x, y, z) => a * x + b * y + c * z - d, p, 9); }; // negatif di belakang bidang

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const spline = (pts, n, closed) => { const m = pts.length, S = closed ? m : m - 1, o = []; const g = (i) => (closed ? pts[(i + m) % m] : pts[clamp(i, 0, m - 1)]); for (let i = 0; i < n + (closed ? 0 : 1); i++) { const u = (i / n) * S, k = min(floor(u), S - 1), t = u - k; o.push(pts[0].map((_, j) => cr(g(k - 1)[j], g(k)[j], g(k + 1)[j], g(k + 2)[j], t))); } return o; };
// Selubung berpenampang superelips sepanjang sumbu Y kerangka. ring: [y, rx, rz, ox, oz, pangkat, rzBelakang]
export const loft = (fr, rings, o = {}) => {
  const N = o.n || 56, y0 = rings[0][0], y1 = rings[rings.length - 1][0], T = new Float64Array((N + 1) * 6), kc = o.kc ?? 0.012, fold = o.fold; const G = (k, j) => { const r = rings[clamp(k, 0, rings.length - 1)]; return j === 0 ? r[1] : j === 1 ? r[2] : j === 2 ? r[6] ?? r[2] : j === 3 ? r[3] || 0 : j === 4 ? r[4] || 0 : r[5] || 2; };
  for (let i = 0; i <= N; i++) { const y = y0 + ((y1 - y0) * i) / N; let k = 0; while (k < rings.length - 2 && rings[k + 1][0] <= y) k++; const a = rings[k][0], b = rings[k + 1][0], h = b - a, t = clamp((y - a) / h); for (let j = 0; j < 6; j++) { const p1 = G(k, j), p2 = G(k + 1, j), m1 = k > 0 ? ((p2 - G(k - 1, j)) / (b - rings[k - 1][0])) * h : p2 - p1, m2 = k < rings.length - 2 ? ((G(k + 2, j) - p1) / (rings[k + 2][0] - a)) * h : p2 - p1, t2 = t * t, t3 = t2 * t; T[i * 6 + j] = (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2; } }
  const { o: O, X, Y, Z } = fr, sc = N / (y1 - y0); let R = 0; for (const r of rings) R = max(R, hypot(r[1], max(r[2], r[6] ?? 0)) + hypot(r[3] || 0, r[4] || 0)); const loc = [0, 0, 0];
  const f = (x, y, z) => { x -= O[0]; y -= O[1]; z -= O[2]; const lx = x * X[0] + y * X[1] + z * X[2], ly = x * Y[0] + y * Y[1] + z * Y[2], lz = x * Z[0] + y * Z[1] + z * Z[2]; let t = (ly - y0) * sc; t = t < 0 ? 0 : t > N - 1e-6 ? N - 1e-6 : t; const i = floor(t), w = t - i, a = i * 6, b = a + 6, L = (j) => T[a + j] + (T[b + j] - T[a + j]) * w; const rx = L(0), qx = lx - L(3), qz = lz - L(4), rz = qz > 0 ? L(1) : L(2), p = L(5); let d; const ax = abs(qx) / rx, az = abs(qz) / rz;
    if (p < 2.02) { const k0 = sqrt(ax * ax + az * az), gx = ax / rx, gz = az / rz, k1 = sqrt(gx * gx + gz * gz); d = k1 < 1e-5 ? -min(rx, rz) : (k0 * (k0 - 1)) / k1; } else { const A = pow(ax, p - 1), B = pow(az, p - 1), s = A * ax + B * az, k0 = pow(s, 1 / p), k1 = (pow(k0, 1 - p) || 0) * hypot(A / rx, B / rz); d = k0 < 1e-3 || !(k1 > 1e-5) ? -min(rx, rz) : (k0 - 1) / k1; if (d < -min(rx, rz)) d = -min(rx, rz); }
    if (fold && d < 0.05 && d > -0.05) d -= fold(atan2(qx, qz), ly, lx, lz); const e = max(y0 - ly, ly - y1); return kc > 0 ? smax(d, e, kc) : max(d, e); };
  const uv = (x, y, z) => { x -= O[0]; y -= O[1]; z -= O[2]; const lx = x * X[0] + y * X[1] + z * X[2], ly = x * Y[0] + y * Y[1] + z * Y[2], lz = x * Z[0] + y * Z[1] + z * Z[2]; const t = clamp((ly - y0) * sc, 0, N - 1e-6), a = floor(t) * 6; return [atan2(lx - T[a + 3], lz - T[a + 4]), ly, (T[a] + T[a + 1]) / 2]; }; void loc;
  return P(f, at(fr, 0, (y0 + y1) / 2, 0), hypot((y1 - y0) / 2, R), uv);
};
// Tabung mengikuti kurva mulus. rs = jari-jari (angka/larik/fungsi t). flat = {n: arah tebal, k: rasio pipih}
export const tube = (pts, rs, { n = (pts.length - 1) * 4, closed = false, flat = null, raw = false } = {}) => {
  const Q = raw ? pts : spline(pts, n, closed), M = Q.length, S = closed ? M : M - 1, rf = typeof rs === 'function' ? rs : Array.isArray(rs) ? (t) => { const u = t * (rs.length - 1), k = min(floor(u), rs.length - 2); return rs[k] + (rs[k + 1] - rs[k]) * (u - k); } : () => rs; const D = new Float64Array(S * 9); let L = 0; const lo = [9, 9, 9], hi = [-9, -9, -9]; let R = 0;
  for (let i = 0; i < M; i++) { const r = rf(i / (closed ? M : M - 1)); R = max(R, r); for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], Q[i][k]); hi[k] = max(hi[k], Q[i][k]); } } for (let i = 0; i < S; i++) { const a = Q[i], b = Q[(i + 1) % M], e = sub(b, a), l2 = dot(e, e) || 1e-12, r0 = rf(i / S), r1 = rf((i + 1) / S); D.set([a[0], a[1], a[2], e[0], e[1], e[2], 1 / l2, r0, r1 - r0], i * 9); } const LS = [0]; for (let i = 0; i < S; i++) LS.push((L += len(sub(Q[(i + 1) % M], Q[i]))));
  const near = [0, 0], ar = nrm(sub(Q[M - 1], Q[0])), rf0 = nrm(cross(ar, abs(ar[1]) > 0.8 ? [1, 0.1, 0] : [0.1, 1, 0])); const f = (x, y, z) => { let best = 9; for (let i = 0; i < S; i++) { const o = i * 9, px = x - D[o], py = y - D[o + 1], pz = z - D[o + 2], ex = D[o + 3], ey = D[o + 4], ez = D[o + 5]; let t = (px * ex + py * ey + pz * ez) * D[o + 6]; t = t < 0 ? 0 : t > 1 ? 1 : t; let qx = px - ex * t, qy = py - ey * t, qz = pz - ez * t; if (flat) { const nn = flat.n, s = (qx * nn[0] + qy * nn[1] + qz * nn[2]) * (1 / flat.k - 1); qx += nn[0] * s; qy += nn[1] * s; qz += nn[2] * s; } const d = sqrt(qx * qx + qy * qy + qz * qz) - (D[o + 7] + D[o + 8] * t); if (d < best) { best = d; near[0] = i; near[1] = t; } } return flat ? best * flat.k : best; };
  return P(f, mul(add(lo, hi), 0.5), len(sub(hi, lo)) / 2 + R, (x, y, z) => { f(x, y, z); const i = near[0], t = near[1], o = i * 9, E = nrm([D[o + 3], D[o + 4], D[o + 5]]), n = nrm(cross(E, rf0)), b = cross(E, n), q = [x - D[o] - D[o + 3] * t, y - D[o + 1] - D[o + 4] * t, z - D[o + 2] - D[o + 5] * t]; return [LS[i] + (LS[i + 1] - LS[i]) * t, 0, atan2(dot(q, b), dot(q, n))]; });
};
// Pita pipih yang mengikuti permukaan: Q titik, Nn arah luar tiap titik. w = setengah lebar, th = setengah tebal.
export const ribbon = (Q, Nn, w, th, { closed = false, rd = 0.0015 } = {}) => {
  const M = Q.length, S = closed ? M : M - 1, D = []; const lo = [9, 9, 9], hi = [-9, -9, -9], wf = typeof w === 'function' ? w : () => w; let L = 0; const LS = [0]; for (const q of Q) for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], q[k]); hi[k] = max(hi[k], q[k]); } for (let i = 0; i < S; i++) { const j = (i + 1) % M, a = Q[i], e = sub(Q[j], a), l = len(e) || 1e-6, T = mul(e, 1 / l); D.push([a, T, l, Nn[i], Nn[j], wf(i / S), wf((i + 1) / S), T, T]); LS.push((L += l)); } for (let i = 0; i < S; i++) { const p = D[i - 1] ?? (closed ? D[S - 1] : null), n = D[i + 1] ?? (closed ? D[0] : null); if (p) D[i][7] = nrm(add(p[1], D[i][1])); if (n) D[i][8] = nrm(add(n[1], D[i][1])); }
  const st = [0, 0, 0]; const f = (x, y, z) => { let best = 9; for (let i = 0; i < S; i++) { const [a, T, l, n0, n1, w0, w1, t0, t1] = D[i], px = x - a[0], py = y - a[1], pz = z - a[2], s = px * T[0] + py * T[1] + pz * T[2], t = s < 0 ? 0 : s > l ? 1 : s / l; const bd = px * px + py * py + pz * pz; if (bd > (best + 0.08 + l) ** 2) continue; let nx = n0[0] + (n1[0] - n0[0]) * t, ny = n0[1] + (n1[1] - n0[1]) * t, nz = n0[2] + (n1[2] - n0[2]) * t; let ux = t0[0] + (t1[0] - t0[0]) * t, uy = t0[1] + (t1[1] - t0[1]) * t, uz = t0[2] + (t1[2] - t0[2]) * t; const iu = 1 / (sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= iu; uy *= iu; uz *= iu; const q = nx * ux + ny * uy + nz * uz; nx -= ux * q; ny -= uy * q; nz -= uz * q; const il = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= il; ny *= il; nz *= il; const bx = uy * nz - uz * ny, by = uz * nx - ux * nz, bz = ux * ny - uy * nx, rx = px - T[0] * t * l, ry = py - T[1] * t * l, rz = pz - T[2] * t * l; const u = abs(rx * nx + ry * ny + rz * nz) - th + rd, v0 = rx * bx + ry * by + rz * bz, v = abs(v0) - (w0 + (w1 - w0) * t) + rd, e = s > 0 && s < l ? -0.01 : abs(rx * T[0] + ry * T[1] + rz * T[2]) + rd - (!closed && ((i === 0 && s <= 0) || (i === S - 1 && s >= l)) ? 0 : max(0.002, rd * 1.3)); const i0 = max(u, 0), i1 = max(v, 0), i2 = max(e, 0), d = sqrt(i0 * i0 + i1 * i1 + i2 * i2) + min(max(u, v, e), 0) - rd; if (d < best) { best = d; st[0] = i; st[1] = t; st[2] = v0; } } return best; };
  const p = P(f, mul(add(lo, hi), 0.5), len(sub(hi, lo)) / 2 + 0.06 + th, (x, y, z) => { f(x, y, z); const i = st[0]; return [LS[i] + (LS[i + 1] - LS[i]) * st[1], st[2], L]; }); p.len = L; p.pts = Q; p.nor = Nn; return p;
};

// ---------- lapisan & karakter ----------
export let side = 1; // sisi yang sedang dihitung untuk bentuk simetris (+1 kiri, −1 kanan)
let WIN = null; // bentuk pemenang (untuk bahan)
export const evalOp = (o, x, y, z) => { if (o.sym) { if (x < 0) { x = -x; side = -1; } else side = 1; } let d = o.f(x, y, z); if (o.sh) d = abs(d + (o.so || 0)) - o.sh; if (o.clip) for (const c of o.clip) d = smax(d, c.f(x, y, z), c.k ?? 0.003); if (o.cut) for (const c of o.cut) d = smax(d, -c.f(x, y, z), c.k ?? 0.003); if (o.disp && d < 0.045 && d > -0.045) d -= o.disp(x, y, z); return o.off ? d - o.off : d; };

export class Layer {
  constructor(name, o = {}) { this.name = name; this.o = { res: 0.005, k: 0.01, b: 'torso', cell: 0.04, mg: 0.055, tex: 1, q: 1, ...o }; this.ops = []; this.C = null; }
  push(p, mode, o = {}) { const L = this.o, op = { ...p, mode, k: L.k, m: L.m, b: L.b, sym: L.sym || 0, ...o }; for (const k of ['m', 'k', 'b']) if (op[k] === undefined) op[k] = L[k]; if (o.clip) op.clip = [].concat(o.clip); if (o.cut) op.cut = [].concat(o.cut); op.id = this.ops.length; this.ops.push(op); this.G = null; return this; }
  add(p, o) { return this.push(p, 0, o); }
  sub(p, o) { return this.push(p, 1, { m: null, ...o }); }
  // Daftar bentuk aktif per sel supaya evaluasi cepat.
  build() {
    if (this.G) return this; const { cell: h, mg } = this.o, lo = [9, 9, 9], hi = [-9, -9, -9]; for (const o of this.ops) if (!o.mode) for (const s of o.sym ? [1, -1] : [1]) for (let k = 0; k < 3; k++) { const c = k ? o.c[k] : o.c[0] * s; lo[k] = min(lo[k], c - o.r - mg - 0.02); hi[k] = max(hi[k], c + o.r + mg + 0.02); } this.lo = lo; this.hi = hi; const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h)); this.n = n; const [nx, ny, nz] = n, T = nx * ny * nz, st = new Int32Array(T + 1), ls = [], lb = new Float32Array(T), hd = h * 0.866; let c = 0;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, c++) { const x = lo[0] + (i + 0.5) * h, y = lo[1] + (j + 0.5) * h, z = lo[2] + (k + 0.5) * h; let near = 9, any = 0; const at0 = ls.length; for (const o of this.ops) { let b = hypot((o.sym ? abs(x) : x) - o.c[0], y - o.c[1], z - o.c[2]) - o.r; if (o.sym && abs(x) < hd) b -= hd; if (b - hd > mg + 0.02) { if (!o.mode) near = min(near, b - hd); continue; } const d = evalOp(o, x, y, z) * 0.75 - hd * 1.05; if (d < mg) { ls.push(o.id); if (!o.mode) any = 1; } else if (!o.mode) near = min(near, d); } if (!any) ls.length = at0; lb[c] = max(min(near, 1), 0.004); st[c + 1] = ls.length; }
    this.G = { st, ls: Int16Array.from(ls), lb }; return this;
  }
  d(x, y, z) {
    const { lo, n, G } = this, h = this.o.cell, i = floor((x - lo[0]) / h), j = floor((y - lo[1]) / h), k = floor((z - lo[2]) / h); if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) { const a = max(lo[0] - x, x - this.hi[0], 0), b = max(lo[1] - y, y - this.hi[1], 0), c = max(lo[2] - z, z - this.hi[2], 0); return sqrt(a * a + b * b + c * c) + this.o.mg * 0.9; }
    const c = (k * n[1] + j) * n[0] + i, s = G.st[c], e = G.st[c + 1]; if (s === e) return G.lb[c]; let d = this.o.mg; for (let q = s; q < e; q++) { const o = this.ops[G.ls[q]], v = evalOp(o, x, y, z); d = o.mode ? smax(d, -v, o.k) : smin(d, v, o.k); } return d;
  }
  // Tanpa daftar sel: lambat, tetapi benar juga jauh dari permukaan (untuk menempelkan tali dll).
  raw(x, y, z) { let d = 9; for (const o of this.ops) { const v = evalOp(o, x, y, z); d = o.mode ? smax(d, -v, o.k) : smin(d, v, o.k); } return d; }
  get far() { return (this._far ||= { d: (x, y, z) => this.raw(x, y, z) }); }
  // Seperti d(), tetapi mencatat bentuk pemenang di WIN.
  w(x, y, z) { const { lo, n, G } = this, h = this.o.cell, i = floor((x - lo[0]) / h), j = floor((y - lo[1]) / h), k = floor((z - lo[2]) / h); WIN = null; if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return 1; const c = (k * n[1] + j) * n[0] + i; let d = this.o.mg, m = 9; for (let q = G.st[c]; q < G.st[c + 1]; q++) { const o = this.ops[G.ls[q]], v = evalOp(o, x, y, z); if (o.mode) { if (o.m && -v > d - 0.0004) { WIN = o; m = -v; } d = smax(d, -v, o.k); } else { const vv = v - (o.pr || 0); if (vv < m) { m = vv; WIN = o; } d = smin(d, v, o.k); } } return d; }
}
export const winner = () => WIN;

export class Kar {
  constructor(id, o = {}) { this.id = id; this.o = o; this.L = []; this.extra = []; }
  layer(name, o) { const l = new Layer(name, o); l.C = this; l.id = this.L.length; this.L.push(l); return l; }
  // Lapisan bantu: tidak ikut jadi model, hanya untuk menempelkan tali.
  bantu(o) { const l = new Layer('bantu', o); l.C = this; return l; }
  build() { for (const l of this.L) l.build(); this.lo = [0, 1, 2].map((k) => min(...this.L.map((l) => l.lo[k]))); this.hi = [0, 1, 2].map((k) => max(...this.L.map((l) => l.hi[k]))); return this; }
  d(x, y, z) { let d = 9; for (const l of this.L) { const v = l.d(x, y, z); if (v < d) d = v; } return d; }
  // Untuk bayangan celah: lapisan yang jauh (nilainya terpotong margin) diabaikan.
  dao(x, y, z) { let d = 9; for (const l of this.L) { const v = l.d(x, y, z); if (v < d && v < l.o.mg * 0.88) d = v; } return d; }
  near(x, y, z) { let d = 9, b = null; for (const l of this.L) { const v = l.d(x, y, z); if (v < d) { d = v; b = l; } } this.dn = d; return b; }
}
export const grad = (L, x, y, z, e = 0.0007) => { const a = L.d(x + e, y - e, z - e), b = L.d(x - e, y - e, z + e), c = L.d(x - e, y + e, z - e), d = L.d(x + e, y + e, z + e), gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = 1 / (sqrt(gx * gx + gy * gy + gz * gz) || 1); return [gx * l, gy * l, gz * l]; };
// Tempelkan titik ke permukaan lapisan (off = jarak di luar permukaan).
export const snap = (L, p, off = 0, it = 18) => { L = L.far || L; let [x, y, z] = p; for (let i = 0; i < it; i++) { const d = L.d(x, y, z) - off; if (abs(d) < 1e-5) break; const g = grad(L, x, y, z, 0.002); x -= g[0] * d * 0.9; y -= g[1] * d * 0.9; z -= g[2] * d * 0.9; } return [x, y, z]; };
// Tali/sabuk/ritsleting yang melekat pada lapisan.
export const strap = (L, pts, w, th, { n = (pts.length - 1) * 7, closed = false, off = 0, sm = 2, ...o } = {}) => { let Q = spline(pts, n, closed).map((p) => snap(L, p, off + th * 0.75)); for (let s = 0; s < sm; s++) Q = Q.map((p, i) => { const a = Q[i - 1] ?? (closed ? Q[Q.length - 1] : p), b = Q[i + 1] ?? (closed ? Q[0] : p); return !closed && (i === 0 || i === Q.length - 1) ? p : mix(p, mix(a, b, 0.5), 0.5); }); let N = Q.map((p) => grad(L.far || L, ...p, 0.004)); for (let s = 0; s < 3; s++) N = N.map((p, i) => nrm(add(p, mul(add(N[i - 1] ?? (closed ? N[N.length - 1] : p), N[i + 1] ?? (closed ? N[0] : p)), 0.5)))); return ribbon(Q, N, w, th, { closed, ...o }); };
export const ringPts = (fr, r, n = 12, y = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * PI; return at(fr, sin(a) * (Array.isArray(r) ? r[0] : r), typeof y === 'function' ? y(a) : y, cos(a) * (Array.isArray(r) ? r[1] : r)); });
