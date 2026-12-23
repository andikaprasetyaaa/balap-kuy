// Tanah berbukit yang menempel mulus ke badan jalan, plus pohon, batu, dan rumput instanced.
import { THREE, mat, FOG, LAMPS, HEAD, SHADOW, NOISE } from '../gfx/common.js';
import { canvas } from '../gfx/textures.js';
import { smoothstep, lerp, rng } from '../../../shared/mathx.js';
import { c3 } from './parts.js';

// Garis kisi yang rapat di sekitar lintasan dan makin renggang di kejauhan.
function lines(a, b, cell, pad) {
  const o = []; for (let v = a; v <= b + cell * 0.5; v += cell) o.push(v);
  let st = cell, v = a, w = o[o.length - 1]; const L = [], R = [];
  while (a - v < pad) { st *= 1.28; v -= st; w += st; L.unshift(v); R.push(w); }
  return [...L, ...o, ...R];
}

export class Terrain {
  // base(x, z, d) = tinggi alami; d = jarak dari tepi jalan. blend = lebar peralihan dari jalan ke alam.
  constructor(w, { cell = 6, near = 60, pad = 900, blend = 34, base, lift = 0, keep = 5 }) {
    const { T, place } = w; Object.assign(this, { w, base, blend, lift, keep });
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.x[i]); x1 = Math.max(x1, T.x[i]); z0 = Math.min(z0, T.z[i]); z1 = Math.max(z1, T.z[i]); }
    const c = cell / Math.min(1, Math.max(0.6, w.q.dens)), X = lines(x0 - near, x1 + near, c, pad), Z = lines(z0 - near, z1 + near, c, pad);
    this.X = X; this.Z = Z; const nx = X.length, nz = Z.length, P = new Float32Array(nx * nz * 3), K = new Float32Array(nx * nz * 4), D = new Float32Array(nx * nz);
    this.H = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const o = j * nx + i, x = X[i], z = Z[j], q = this.sample(x, z, place);
      this.H[o] = q.h; D[o] = q.d; P[o * 3] = x; P[o * 3 + 1] = q.h; P[o * 3 + 2] = z;
      if (q.i >= 0) { const n = q.i, dx = x - T.x[n], dz = z - T.z[n]; K.set([n * T.ds + dx * T.tx[n] + dz * T.tz[n], q.h - T.y[n], dx * T.rx[n] + dz * T.rz[n], T.hd[n]], o * 4); } else K.set([0, 999, 0, 0], o * 4);
    }
    const N = new Float32Array(nx * nz * 3), idx = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = Math.max(0, i - 1), b = Math.min(nx - 1, i + 1), e = Math.max(0, j - 1), f = Math.min(nz - 1, j + 1);
      const gx = (this.H[j * nx + b] - this.H[j * nx + a]) / (X[b] - X[a]), gz = (this.H[f * nx + i] - this.H[e * nx + i]) / (Z[f] - Z[e]), l = Math.hypot(gx, 1, gz);
      N.set([-gx / l, 1 / l, -gz / l], (j * nx + i) * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aTk', new THREE.BufferAttribute(K, 4)); g.setAttribute('aD', new THREE.BufferAttribute(D, 1));
    // Dibagi beberapa petak supaya bagian di luar pandangan tidak ikut digambar.
    this.group = new THREE.Group(); const S = 5;
    this.chunks = []; for (let cj = 0; cj < S; cj++) for (let ci = 0; ci < S; ci++) {
      const ia = Math.floor((ci / S) * (nx - 1)), ib = Math.floor(((ci + 1) / S) * (nx - 1)), ja = Math.floor((cj / S) * (nz - 1)), jb = Math.floor(((cj + 1) / S) * (nz - 1)); idx.length = 0;
      for (let j = ja; j < jb; j++) for (let i = ia; i < ib; i++) { const o = j * nx + i; if ((i + j) & 1) idx.push(o, o + nx, o + 1, o + 1, o + nx, o + nx + 1); else idx.push(o, o + nx, o + nx + 1, o, o + nx + 1, o + 1); }
      const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
      const b = new THREE.Box3(); for (let j = ja; j <= jb; j++) for (let i = ia; i <= ib; i++) b.expandByPoint(new THREE.Vector3(X[i], this.H[j * nx + i], Z[j])); q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); this.chunks.push(q);
    }
  }
  sample(x, z, place = this.w.place) {
    const T = this.w.T, R = this.blend + 22; let sw = 0, sy = 0, best = -1, bd = 1e9;
    const c = place.cell, n = Math.ceil(R / c), seen = new Set();
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const k = place.key(x + a * c, z + b * c); if (seen.has(k)) continue; seen.add(k); const l = place.h.get(k); if (!l) continue;
      for (const i of l) {
        const d2 = (T.x[i] - x) ** 2 + (T.z[i] - z) ** 2; if (d2 > R * R) continue; const d = Math.sqrt(d2), e = d - T.hw[i] - T.shoulder; const lat = (x - T.x[i]) * T.rx[i] + (z - T.z[i]) * T.rz[i];
        if (e < bd) { bd = e; best = i; }
        const q = 1 / Math.pow(Math.max(d, 2), 5) * (1 - d / R); sw += q; sy += q * (T.y[i] + T.bank[i] * Math.max(-T.hw[i], Math.min(T.hw[i], lat)));
      }
    }
    const nat = this.base(x, z, bd); if (best < 0) return { h: nat, d: 99, i: -1 };
    const road = sy / sw, t = smoothstep(this.keep, this.blend, bd); let h = lerp(road - 0.12 + this.lift, nat, t);
    h -= smoothstep(1.4, -0.6, bd) * 1.1; // sembunyi di bawah aspal
    return { h, d: bd, i: best };
  }
  // Tinggi terain di titik mana pun (interpolasi kisi).
  at(x, z) {
    const f = (L, v) => { let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= v) a = m; else b = m; } return [a, Math.max(0, Math.min(1, (v - L[a]) / (L[b] - L[a])))]; };
    const [i, u] = f(this.X, x), [j, v] = f(this.Z, z), n = this.X.length, H = this.H, o = j * n + i;
    return lerp(lerp(H[o], H[o + 1], u), lerp(H[o + n], H[o + n + 1], u), v);
  }
  mesh(material) { for (const g of this.chunks) this.group.add(new THREE.Mesh(g, material)); return this.group; }
}

// type: 0 kebun teh, 1 pasir vulkanik, 2 pesisir Bali
export function terrainMaterial(w, type, c = {}) {
  const q = w.q, col = { a: '#2f4a1e', b: '#5a4a30', r: '#4a4640', g: '#3a4a22', ...c };
  return mat({
    defines: { TY: type, ...(q.shadow && { USE_SHADOW: 1 }), NHEAD: q.heads, ...(q.name === 'rendah' && { LOWQ: 1 }) },
    uniforms: { tA: { value: w.tex.asph.map }, cA: { value: c3(col.a) }, cB: { value: c3(col.b) }, cR: { value: c3(col.r) }, cG: { value: c3(col.g) }, uNA: { value: c3(w.th.neonA) }, sea: { value: c.sea ?? -99 } },
    vs: 'attribute vec4 aTk; attribute float aD; varying vec3 vP, vN; varying vec4 vT; varying float vD; void main(){ vP = position; vN = normal; vT = aTk; vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fs: /* glsl */`varying vec3 vP, vN; varying vec4 vT; varying float vD; uniform sampler2D tA; uniform vec3 cA, cB, cR, cG, uNA; uniform float sea; ${FOG} ${LAMPS} ${HEAD} ${SHADOW} ${NOISE}
      void main(){
        vec3 n = normalize(vN); float dist = length(cameraPosition - vP); vec4 a = texture2D(tA, vP.xz * 0.11), b = texture2D(tA, vP.xz * 0.019); vec3 base; vec3 emi = vec3(0.0); float ao = 1.0;
        float rock = smoothstep(0.82, 0.66, n.y + (a.g - 0.5) * 0.12);
        #if TY == 0
          // baris semak teh mengikuti kontur
          float tz = vP.y * 1.15 + vnoise(vP.xz * 0.02) * 26.0 + vP.x * 0.05; float fz = fwidth(tz); float row = abs(fract(tz * 0.62) - 0.5) * 2.0; float rw = mix(smoothstep(0.92, 0.55, row), 0.62, smoothstep(0.25, 0.9, fz));
          float bush = 0.6 + 0.65 * vnoise(vP.xz * 2.3) * (1.0 - smoothstep(20.0, 90.0, dist)) + 0.2 * a.r; vec3 tea = mix(cA * 0.75, cA * vec3(1.35, 1.4, 0.9), a.r) * bush; float field = smoothstep(0.38, 0.5, vnoise(vP.xz * 0.011 + 3.0));
          vec3 grass = cG * (0.55 + 0.7 * a.r) * (0.7 + 0.5 * b.g); base = mix(grass, mix(cB * (0.35 + 0.5 * a.r), tea, rw), field * smoothstep(3.0, 7.0, vD)); ao = mix(1.0, 0.62 + 0.38 * rw, field); base = mix(base, cR * (0.5 + 0.8 * a.g), rock);
          base = mix(cB * (0.6 + 0.6 * a.r), base, smoothstep(0.3, 1.8, vD + (a.g - 0.5) * 1.5));
        #elif TY == 1
          float rp = sin((vP.x * 0.8 + vP.z * 0.35 + vnoise(vP.xz * 0.12) * 7.0) * 2.1) * (1.0 - smoothstep(12.0, 55.0, dist)); base = cA * (0.62 + 0.45 * a.r + 0.35 * b.a + 0.05 * rp); n = normalize(n + vec3(rp * 0.09 + (a.r - 0.5) * 0.12, 0.0, (a.g - 0.5) * 0.12)); base = mix(base, cR * (0.45 + 0.8 * a.g), rock * 0.9);
          base = mix(base, cB * (0.5 + 0.5 * a.r), smoothstep(0.55, 0.7, b.g) * 0.5);
          // retakan lava di dataran jauh
          #ifndef LOWQ
            float cr = abs(vnoise(vP.xz * 0.035) - 0.5) + abs(vnoise(vP.xz * 0.12 + 9.0) - 0.5) * 0.25; float lv = smoothstep(0.03, 0.0, cr) * smoothstep(26.0, 44.0, vD) * step(vP.y, 9.0); emi += vec3(3.2, 0.62, 0.06) * lv * (0.5 + 0.5 * vnoise(vP.xz * 0.3 - uTime * 0.4)); base *= 1.0 - 0.8 * smoothstep(0.07, 0.02, cr) * smoothstep(26.0, 44.0, vD);
          #endif
        #else
          vec3 grass = mix(cG, cA, b.g) * (0.55 + 0.7 * a.r); float tr = smoothstep(0.42, 0.55, vnoise(vP.xz * 0.012 + 7.0)) * step(1.5, vP.y); float st = fract(vP.y * 0.55); base = mix(grass, mix(cB * 0.55, cA * vec3(1.25, 1.35, 0.7) * (0.7 + 0.4 * a.r), smoothstep(0.06, 0.16, st)), tr * smoothstep(6.0, 14.0, vD));
          base = mix(base, cR * (0.5 + 0.8 * a.g), rock); float sand = smoothstep(sea + 3.4, sea + 2.0, vP.y + (a.g - 0.5)); base = mix(base, cB * (0.85 + 0.35 * a.r), sand); float wetS = smoothstep(sea + 0.9, sea + 0.2, vP.y); base *= 1.0 - 0.5 * wetS; base = mix(cB * (0.55 + 0.5 * a.r), base, smoothstep(0.3, 2.0, vD + (a.g - 0.5) * 1.5));
        #endif
        vec3 lit = ambient(n) + uSunCol * max(dot(n, uSunDir), 0.0) * shadowAt(vP) + headLight(vP, n);
        if (vT.y < 40.0) { float s = sin(vT.w), c = cos(vT.w); lit += lampDiffuse(vT.xyz, vec3(n.x * s + n.z * c, n.y, -n.x * c + n.z * s)) * smoothstep(40.0, 16.0, vD); }
        gl_FragColor = vec4(applyFog(base * lit * ao + emi, vP), 1.0); }`,
  });
}

// ---------- pohon ----------
let pine;
function pineTex() {
  if (pine) return pine;
  const W = 256, H = 512, [c, g] = canvas(W * 2, H), r = rng(12);
  for (let k = 0; k < 2; k++) {
    g.save(); g.translate(W * k, 0); g.fillStyle = '#3a2a1c'; g.fillRect(W / 2 - 6, 60, 12, H - 60);
    if (k === 0) for (let y = H - 70; y > 16; y -= 7) { // cemara/pinus
      const t = 1 - y / (H - 50), w = (1 - t) ** 0.85 * 108 * (0.75 + r() * 0.35) + 4;
      for (const s of [-1, 1]) for (let j = 0; j < 5; j++) { const l = w * (0.45 + r() * 0.6), d = 12 + r() * 20; g.strokeStyle = `rgb(${16 + r() * 26 + t * 26},${36 + r() * 36 + t * 34},${22 + r() * 18})`; g.lineWidth = 3 + r() * 4; g.beginPath(); g.moveTo(W / 2, y - 6); g.quadraticCurveTo(W / 2 + s * l * 0.5, y - 6, W / 2 + s * l, y + d); g.stroke(); }
    } else { // pohon rindang: beberapa gumpalan daun kecil dengan celah langit
      g.strokeStyle = '#3a2a1c'; g.lineWidth = 9; for (const [x, y] of [[60, 210], [200, 190], [128, 130], [90, 300], [176, 290]]) { g.beginPath(); g.moveTo(W / 2, 400); g.quadraticCurveTo(W / 2, (y + 400) / 2, x, y); g.stroke(); }
      for (let c2 = 0; c2 < 15; c2++) { const a = r() * 6.28, q = Math.sqrt(r()) * 0.86, cx = W / 2 + Math.cos(a) * q * 92, cy = 200 + Math.sin(a) * q * 150, R = 24 + r() * 22; for (let i = 0; i < 150; i++) { const b = r() * 6.28, m = Math.sqrt(r()) * R * (0.7 + r() * 0.55), x = cx + Math.cos(b) * m, y = cy + Math.sin(b) * m * 0.72, l = 0.25 + 0.75 * Math.max(0, 0.5 - Math.sin(b) * m / R * 0.6) * (1 - cy / 460); g.fillStyle = `rgb(${18 + 62 * l + r() * 14},${34 + 84 * l + r() * 16},${14 + 24 * l})`; g.beginPath(); g.ellipse(x, y, 2.6 + r() * 3.6, 1.6 + r() * 2.2, r() * 3, 0, 7); g.fill(); } }
    }
    g.restore();
  }
  pine = new THREE.CanvasTexture(c); pine.colorSpace = THREE.SRGBColorSpace; pine.anisotropy = 4; return pine;
}
// list: {x,y,z,s,k(0 pinus | 1 rindang)}
export function makeTrees(list, w) {
  const g = new THREE.BufferGeometry(), p = [], u = [], ix = [], nn = 3;
  for (let k = 0; k < nn; k++) { const a = (k / nn) * Math.PI, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, o = p.length / 3; p.push(-c, 0, -s, c, 0, s, c, 2, s, -c, 2, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const A = new Float32Array(list.length * 4), B = new Float32Array(list.length * 2); list.forEach((t, i) => { A.set([t.x, t.y, t.z, t.s], i * 4); B.set([t.k || 0, (i * 0.618) % 1], i * 2); });
  const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.attributes.position = g.attributes.position; ig.attributes.uv = g.attributes.uv; ig.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4)); ig.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 2)); ig.instanceCount = list.length;
  const m = mat({
    side: THREE.DoubleSide, uniforms: { t: { value: pineTex() } }, defines: { NHEAD: w.q.heads },
    vs: 'attribute vec4 aA; attribute vec2 aB; uniform float uTime; varying vec2 vU; varying vec3 vP; varying float vH, vR; void main(){ float a = aB.y * 6.283; mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a)); vec3 q = position * aA.w; q.xz = r * q.xz * (aB.x > 0.5 ? 1.25 : 1.0); if (aB.x > 0.5) q.y *= 0.72; q.x += sin(uTime * 1.2 + aA.x) * position.y * position.y * 0.045; vP = q + aA.xyz; vU = vec2((uv.x + aB.x) * 0.5, uv.y); vH = position.y * 0.5; vR = aB.y; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fs: `uniform sampler2D t; varying vec2 vU; varying vec3 vP; varying float vH, vR; ${FOG} ${HEAD} void main(){ vec4 q = texture2D(t, vU); if (q.a < 0.42) discard; vec3 l = ambient(vec3(0.0, vH * 1.6 - 0.6, 0.0)) + uSunCol * (0.18 + 0.42 * vH) + headLight(vP, vec3(0.0, 1.0, 0.0)) * 0.8; vec3 c = q.rgb * l * (0.75 + 0.5 * vR) * (0.5 + 0.5 * vH) * 3.4; gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
  const o = new THREE.Mesh(ig, m); o.frustumCulled = false; return o;
}

// Palem: batang melengkung + pelepah berjumbai.
export function makePalms(list, w) {
  const g = new THREE.BufferGeometry(), p = [], n = [], c = [], ix = [], H = 7, bend = (y) => 0.9 * (y / H) ** 2;
  const seg = w.q.name === 'rendah' ? 4 : 6, sides = 6;
  for (let j = 0; j <= seg; j++) { const y = (j / seg) * H, r = 0.2 - 0.09 * (j / seg) + (j === 0 ? 0.1 : 0); for (let k = 0; k <= sides; k++) { const a = (k / sides) * 6.2832; p.push(Math.sin(a) * r + bend(y), y, Math.cos(a) * r); n.push(Math.sin(a), 0.1, Math.cos(a)); c.push(0, y, 0); } }
  for (let j = 0; j < seg; j++) for (let k = 0; k < sides; k++) { const o = j * (sides + 1) + k; ix.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1); }
  const F = 11, fs = w.q.name === 'rendah' ? 4 : 6;
  for (let f = 0; f < F; f++) {
    const a = (f / F) * 6.2832 + (f % 3) * 0.2, up = 0.55 + 0.35 * ((f * 7) % 3) / 2, L = 3.3 + ((f * 5) % 4) * 0.22, dx = Math.sin(a), dz = Math.cos(a), o = p.length / 3;
    for (let j = 0; j <= fs; j++) {
      const t = j / fs, d = t * L * (1 - 0.18 * t), y = H - 0.05 + up * 1.5 * t - 3.0 * t * t, w2 = 0.62 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.88), dr = 0.32 * w2;
      p.push(bend(H) + dx * d - dz * w2, y - dr, dz * d + dx * w2, bend(H) + dx * d, y, dz * d, bend(H) + dx * d + dz * w2, y - dr, dz * d - dx * w2);
      n.push(-dz * 0.35, 0.9, dx * 0.35, 0, 1, 0, dz * 0.35, 0.9, -dx * 0.35); c.push(1, t, 1, 1, t, 0, 1, t, 1);
    }
    for (let j = 0; j < fs; j++) for (let k = 0; k < 2; k++) { const v = o + j * 3 + k; ix.push(v, v + 3, v + 1, v + 1, v + 3, v + 4); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
  const m = mat({
    side: THREE.DoubleSide, defines: { ...(w.q.shadow && { USE_SHADOW: 1 }) },
    vs: 'attribute vec3 aK; uniform float uTime; varying vec3 vP, vN, vK; void main(){ vec3 q = position; vec4 b = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float k = aK.x > 0.5 ? 0.12 + aK.y * 0.35 : 0.02 * q.y * 0.4; q.x += sin(uTime * 1.5 + b.x * 0.3) * k; q.y += cos(uTime * 2.1 + b.z + q.x) * k * 0.35 * aK.x; vec4 w = instanceMatrix * vec4(q, 1.0); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vK = aK; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `varying vec3 vP, vN, vK; ${FOG} ${SHADOW} void main(){ vec3 n = normalize(vN); vec3 b; float tr = 0.0; if (vK.x > 0.5) { if (abs(vK.z) > 0.12 && fract(vK.y * 26.0 - abs(vK.z) * 1.6) < 0.34 * smoothstep(0.1, 0.5, abs(vK.z))) discard; b = mix(vec3(0.05, 0.11, 0.03), vec3(0.16, 0.22, 0.05), vK.y); if (abs(vK.z) < 0.1) b = vec3(0.2, 0.2, 0.08); if (!gl_FrontFacing) n = -n; tr = 0.5; } else b = vec3(0.15, 0.10, 0.075) * (0.7 + 0.4 * step(0.3, fract(vK.y * 3.2)));
      float d = dot(n, uSunDir); vec3 l = ambient(n) + uSunCol * (max(d, 0.0) + tr * max(-d, 0.0)) * mix(shadowAt(vP), 1.0, 0.3); gl_FragColor = vec4(applyFog(b * l * 2.7, vP), 1.0); }`,
  });
  const im = new THREE.InstancedMesh(g, m, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.r || 0, 0); o.scale.setScalar(t.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.computeBoundingSphere(); im.layers.enable(1); return im;
}

// Bongkah batu.
export function makeRocks(list, w, col) {
  const g0 = new THREE.IcosahedronGeometry(1, 1), P = g0.attributes.position, r = rng(5), seen = {};
  for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(2)).join(); const s = (seen[k] ??= 0.72 + r() * 0.5); P.setXYZ(i, P.getX(i) * s, Math.max(-0.35, P.getY(i) * s * 0.75), P.getZ(i) * s); }
  g0.computeVertexNormals();
  const m = mat({ defines: { ...(w.q.shadow && { USE_SHADOW: 1 }) }, uniforms: { c: { value: c3(col) } }, vs: 'varying vec3 vP, vN; void main(){ vec4 q = instanceMatrix * vec4(position, 1.0); vP = q.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * q; }', fs: `varying vec3 vP, vN; uniform vec3 c; ${FOG} ${HEAD} ${SHADOW} ${NOISE} void main(){ vec3 n = normalize(vN); vec3 b = c * (0.55 + 0.7 * vnoise(vP.xz * 1.6 + vP.y * 2.0)); vec3 l = ambient(n) + uSunCol * max(dot(n, uSunDir), 0.0) * shadowAt(vP) + headLight(vP, n); gl_FragColor = vec4(applyFog(b * l, vP), 1.0); }` });
  const im = new THREE.InstancedMesh(g0, m, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.r || 0, 0); o.scale.set(t.s, t.s * (t.h || 1), t.s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.computeBoundingSphere(); im.layers.enable(1); return im;
}

// Menebar titik acak di sekitar jalan. test(x,z,edge) boleh menolak.
export function scatter(w, count, dMin, dMax, fn, r = w.r) {
  const { T, place } = w; let k = 0;
  for (let i = 0; i < count; i++) {
    const s = r.int(0, T.n - 1), sd = r.chance(0.5) ? 1 : -1, d = lerp(dMin, dMax, r() ** 1.6), p = place.side(s, sd * (T.hw[s] + T.shoulder + d)), x = p.x + (r() - 0.5) * 3, z = p.z + (r() - 0.5) * 3, e = place.edge(x, z, 40);
    if (e < dMin * 0.8) continue; if (fn(x, z, e, s, sd) !== false) k++;
  }
  return k;
}
