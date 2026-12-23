// Efek partikel, jejak ban, dan pita cahaya. Semua digambar dalam segelintir draw call.
import { THREE, U, mat, FOG } from '../gfx/common.js';
import { spriteTex, SPR } from '../gfx/textures.js';
import { clamp, lerp } from '../../../shared/mathx.js';

const STRIDE = 16;
export class Sprites {
  constructor(max) {
    this.max = max; this.n = 0; this.live = []; this.free = []; this.data = new Float32Array(max * STRIDE);
    const g = (this.geo = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.ib = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1).setUsage(THREE.DynamicDrawUsage); ['a0', 'a1', 'a2', 'a3'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0;
    this.mat = mat({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
      uniforms: { t: { value: spriteTex() } },
      vs: `attribute vec4 a0, a1, a2, a3; varying vec2 vU; varying vec4 vC; varying vec3 vP; varying float vA; void main(){
        vec2 q = position.xy; float c = cos(a2.x), s = sin(a2.x); vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c); vec4 mv; float md = a3.w;
        if (md < 0.5) { mv = viewMatrix * vec4(a0.xyz, 1.0); mv.xy += r * a0.w; }
        else if (md < 1.5) { mv = viewMatrix * vec4(a0.xyz, 1.0); vec3 ax = (viewMatrix * vec4(a3.xyz, 0.0)).xyz; vec3 toC = normalize(mv.xyz); vec3 sd = normalize(cross(ax, toC) + 1e-5); mv.xyz += ax * q.x + sd * q.y * a0.w; }
        else { mv = viewMatrix * vec4(a0.xyz + vec3(r.x, 0.0, r.y) * a0.w, 1.0); }
        float cell = a2.y; vU = (vec2(mod(cell, 4.0), 3.0 - floor(cell / 4.0)) + clamp(q * 0.5 + 0.5, 0.01, 0.99)) * 0.25; vC = a1; vA = a2.z; vP = (inverse(viewMatrix) * mv).xyz; mv.z += a2.w; gl_Position = projectionMatrix * mv; }`,
      fs: `varying vec2 vU; varying vec4 vC; varying vec3 vP; varying float vA; uniform sampler2D t; ${FOG} void main(){ vec4 q = texture2D(t, vU); float a = q.a * vC.a; if (a < 0.004) discard; float f = fogAmount(vP); float nd = length(vP - cameraPosition); a *= mix(smoothstep(2.0, 8.0, nd), 1.0, vA * step(0.5, vA)); vec3 c = q.rgb * vC.rgb; vec3 fc = fogColor(normalize(vP - cameraPosition)); gl_FragColor = vec4((mix(c, fc, f * (1.0 - vA)) * mix(1.0, 1.0 - f, vA)) * a, a * (1.0 - vA)); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  // Partikel yang hidup beberapa saat.
  emit(o) { if (this.live.length >= this.max * 0.8) return null; const p = this.free.pop() || {}; Object.assign(p, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 1, s1: 1, r: 1, gg: 1, b: 1, a: 1, a1: 0, add: 0, rot: 0, vr: 0, cell: 4, life: 1, t: 0, st: 0, bias: 0, floor: null, gnd: null, fade: 1, md: 0, fr: 0 }, o); this.live.push(p); return p; }
  begin() { this.n = 0; }
  // Satu gambar untuk frame ini saja.
  push(x, y, z, size, cell, r, g, b, a, add = 1, rot = 0, bias = 0, ax = 0, ay = 0, az = 0, md = 0) { if (this.n >= this.max) return; const d = this.data, o = this.n++ * STRIDE; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a; d[o + 8] = rot; d[o + 9] = cell; d[o + 10] = add; d[o + 11] = bias; d[o + 12] = ax; d[o + 13] = ay; d[o + 14] = az; d[o + 15] = md; }
  update(dt) {
    const L = this.live;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]; p.t += dt; if (p.t >= p.life) { this.free.push(p); L[i] = L[L.length - 1]; L.pop(); continue; }
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt; if (p.floor !== null && p.y < p.floor) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      const f = p.t / p.life, e = 1 - (1 - f) * (1 - f); if (p.gnd !== null) { const mn = p.gnd + lerp(p.s0, p.s1, e) * 0.74; if (p.y < mn) p.y = mn; } const a = lerp(p.a, p.a1, f ** p.fade) * (f < 0.06 ? f / 0.06 : 1);
      // gerak patah-patah ala animasi gambar tangan
      const rot = p.fr ? Math.floor(p.t * p.fr) * 1.7 + p.rot : p.rot;
      if (p.st) this.push(p.x, p.y, p.z, lerp(p.s0, p.s1, e), p.cell, p.r, p.gg, p.b, a, p.add, 0, p.bias, p.vx * p.st, p.vy * p.st, p.vz * p.st, 1); else this.push(p.x, p.y, p.z, lerp(p.s0, p.s1, e), p.cell, p.r, p.gg, p.b, a, p.add, rot, p.bias, 0, 0, 0, p.md);
    }
  }
  end() { this.geo.instanceCount = this.n; if (this.n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, this.n * STRIDE); this.ib.needsUpdate = true; } }
  clear() { this.live.length = 0; this.n = 0; this.geo.instanceCount = 0; }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

// Pita di permukaan jalan (bekas ban) atau di udara (jejak lampu). Buffer melingkar.
export class Ribbons {
  constructor(max, { add = false, life = 10 }) {
    this.max = max; this.i = 0; this.last = new Map(); const n = max * 4; this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.t0 = new Float32Array(n).fill(-999); const ix = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) ix.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6);
    const g = (this.geo = new THREE.BufferGeometry()); g.setIndex(new THREE.BufferAttribute(ix, 1)); this.A = [['position', this.pos, 3], ['aC', this.col, 4], ['aT', this.t0, 1]].map(([k, a, s]) => { const b = new THREE.BufferAttribute(a, s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
    this.mat = mat({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, ...(add ? { blending: THREE.AdditiveBlending } : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
      uniforms: { uLife: { value: life } },
      vs: 'attribute vec4 aC; attribute float aT; uniform float uTime, uLife; varying vec4 vC; varying vec3 vP; void main(){ float f = clamp((uTime - aT) / uLife, 0.0, 1.0); vC = vec4(aC.rgb, aC.a * (1.0 - f) * (1.0 - f)); vP = position; gl_Position = f >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fs: `varying vec4 vC; varying vec3 vP; ${FOG} void main(){ float f = 1.0 - fogAmount(vP); gl_FragColor = ${add ? 'vec4(vC.rgb * vC.a * f, 0.0)' : 'vec4(vC.rgb * vC.a * f, vC.a * f)'}; }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = add ? 19 : 2; this.d0 = -1;
  }
  // Menambah ruas untuk emiter id: tepi kiri a, tepi kanan b (vec3 array), warna, alfa.
  add(id, ax, ay, az, bx, by, bz, r, g, b, a, minD = 0.35) {
    const l = this.last.get(id), t = U.uTime.value;
    if (!l) { this.last.set(id, { p: [ax, ay, az, bx, by, bz], a, t }); return; }
    const d = Math.hypot(ax - l.p[0], az - l.p[2]); if (d < minD) return; if (d > 14 || t - l.t > 0.25) { l.p = [ax, ay, az, bx, by, bz]; l.a = a; l.t = t; return; }
    const i = this.i, v = i * 4, P = this.pos, C = this.col; P.set(l.p, v * 3); P.set([ax, ay, az, bx, by, bz], v * 3 + 6); C.set([r, g, b, l.a, r, g, b, l.a, r, g, b, a, r, g, b, a], v * 4); this.t0[v] = this.t0[v + 1] = l.t; this.t0[v + 2] = this.t0[v + 3] = t;
    if (this.d0 < 0) { this.d0 = i; this.dn = 0; } this.dn++; this.i = (i + 1) % this.max; l.p = [ax, ay, az, bx, by, bz]; l.a = a; l.t = t;
  }
  stop(id) { this.last.delete(id); }
  flush() {
    if (this.d0 < 0) return; const wrap = this.d0 + this.dn > this.max;
    for (const b of this.A) { b.clearUpdateRanges(); const s = b.itemSize * 4; if (wrap) { b.addUpdateRange(this.d0 * s, (this.max - this.d0) * s); b.addUpdateRange(0, (this.d0 + this.dn - this.max) * s); } else b.addUpdateRange(this.d0 * s, this.dn * s); b.needsUpdate = true; }
    this.d0 = -1;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

const R = Math.random, rr = (a, b) => a + (b - a) * R();
const hexc = new Map();
export const rgb = (h) => { if (!hexc.has(h)) { const c = new THREE.Color(h || '#ffffff'); hexc.set(h, [c.r, c.g, c.b]); } return hexc.get(h); };

export class Fx {
  constructor(scene, q, th) {
    this.q = q; this.k = q.part; this.th = th; this.sp = new Sprites(Math.round(1500 * Math.min(1, q.part) + 260)); this.skid = new Ribbons(q.part > 0.6 ? 2200 : 900, { life: 14 }); this.trail = new Ribbons(q.part > 0.6 ? 1400 : 500, { add: true, life: 0.42 });
    for (const o of [this.sp, this.skid, this.trail]) scene.add(o.mesh); this.acc = new Map();
    this.dirt = !!th.dust; // arena berpasir
  }
  // Laju emisi per detik yang tidak tergantung frame rate.
  rate(id, perSec, dt) { let a = (this.acc.get(id) || 0) + perSec * this.k * dt; const n = Math.floor(a); this.acc.set(id, a - n); return Math.min(n, 6); }
  smoke(x, y, z, vx, vz, c, k = 1) {
    const s = rr(0.42, 0.7) * k, v = c || [0.85, 0.87, 0.92], j = rr(0.75, 1.05); this.sp.emit({ x: x + rr(-0.15, 0.15), y: y + 0.22, z: z + rr(-0.15, 0.15), vx: vx * 0.22 + rr(-1, 1), vy: rr(0.5, 1.7), vz: vz * 0.22 + rr(-1, 1), drag: 1.6, s0: s * 0.55, s1: s * rr(1.9, 2.9), r: v[0] * j, gg: v[1] * j, b: v[2] * j, a: 0.9, a1: 0, fade: 1.8, gnd: y, rot: rr(0, 6.3), vr: rr(-0.8, 0.8), cell: SPR.asap + ((R() * 3) | 0), life: rr(0.45, 0.85), add: 0, fr: 0 });
  }
  haze(x, y, z, vx, vz, k = 1, c = [0.6, 0.62, 0.68], life = 1.5) { const s = rr(0.7, 1.2) * k; this.sp.emit({ x, y: y + 0.25, z, vx: vx * 0.3 + rr(-0.8, 0.8), vy: rr(0.3, 0.9), vz: vz * 0.3 + rr(-0.8, 0.8), drag: 1.2, s0: s, s1: s * 3.4, r: c[0], gg: c[1], b: c[2], a: 0.42, rot: rr(0, 6.3), vr: rr(-0.4, 0.4), cell: SPR.halus, gnd: y, life: life * rr(0.7, 1.2) }); }
  spray(x, y, z, vx, vz, sp) { const k = clamp(sp / 60, 0.2, 1.2); this.sp.emit({ x, y: y + 0.12, z, vx: vx * 0.42 + rr(-1.4, 1.4), vy: rr(1.2, 3.4) * k, vz: vz * 0.42 + rr(-1.4, 1.4), g: 4, drag: 1.8, s0: 0.25, s1: rr(1.3, 2.5) * k, r: 0.5, gg: 0.56, b: 0.68, a: 0.26 * k, rot: rr(0, 6.3), cell: SPR.halus, life: rr(0.35, 0.7) }); }
  sparks(x, y, z, nx, nz, vx, vz, n, c = [6, 3.0, 0.9]) { for (let i = 0; i < n * this.k; i++) { const s = rr(2, 9); this.sp.emit({ x, y: y + rr(-0.1, 0.3), z, vx: vx * rr(0.35, 0.85) + nx * s + rr(-2, 2), vy: rr(0.5, 6), vz: vz * rr(0.35, 0.85) + nz * s + rr(-2, 2), g: 16, drag: 0.6, s0: 0.03, s1: 0.012, r: c[0], gg: c[1], b: c[2], a: 1, a1: 0, add: 1, cell: SPR.percik, life: rr(0.25, 0.75), st: 0.028, floor: y - 0.5 }); } }
  flame(p, dir, c, k = 1, vx = 0, vz = 0) { const s = rr(0.16, 0.26) * k; this.sp.push(p.x + dir.x * 0.3 * k, p.y, p.z + dir.z * 0.3 * k, s * 0.75, SPR.api, c[0] * 5, c[1] * 5, c[2] * 5, 0.95, 1, 0, 0.1, dir.x * rr(0.42, 0.62) * k, 0, dir.z * rr(0.42, 0.62) * k, 1); this.sp.push(p.x + dir.x * 0.1, p.y, p.z + dir.z * 0.1, 0.42 * k, SPR.glow, c[0] * 2.2, c[1] * 2.2, c[2] * 2.2, 0.55, 1, 0, 0.1); if (R() < 0.25 * this.k) this.sp.emit({ x: p.x, y: p.y, z: p.z, vx: vx * 0.5 + dir.x * 5 + rr(-1, 1), vy: rr(-0.3, 1), vz: vz * 0.5 + dir.z * 5 + rr(-1, 1), drag: 2, s0: 0.06, s1: 0.02, r: c[0] * 5, gg: c[1] * 5, b: c[2] * 5, a: 1, add: 1, cell: SPR.glow, life: rr(0.15, 0.4) }); }
  pop(p) { this.flame(p, { x: 0, z: 0 }, [1.6, 0.7, 0.2], 0.9); }
  ring(x, y, z, r0, r1, c, life = 0.6, flat = true, a = 1) { this.sp.emit({ x, y: y + 0.3, z, s0: r0, s1: r1, r: c[0] * 2.6, gg: c[1] * 2.6, b: c[2] * 2.6, a, a1: 0, add: 1, cell: SPR.cincin, life, md: flat ? 2 : 0, fade: 1.5 }); }
  flash(x, y, z, s, c, life = 0.25) { this.sp.emit({ x, y, z, s0: s, s1: s * 1.25, r: c[0] * 4, gg: c[1] * 4, b: c[2] * 4, a: 1, add: 1, cell: SPR.glow, life, bias: 0.6 }); }
  burst(x, y, z, c, n = 14, cell = SPR.bintang, sp = 6, s = 0.22, add = 0.4) { for (let i = 0; i < n * this.k; i++) { const a = R() * 6.28, v = rr(0.3, 1) * sp; this.sp.emit({ x, y, z, vx: Math.cos(a) * v, vy: rr(0.2, 1) * sp * 0.8, vz: Math.sin(a) * v, g: 9, drag: 1.5, s0: s * rr(0.7, 1.4), s1: s * 0.3, r: c[0] * 2, gg: c[1] * 2, b: c[2] * 2, a: 1, a1: 0.2, add, rot: rr(0, 6), vr: rr(-6, 6), cell, life: rr(0.5, 1.1), bias: 0.3 }); } }
  boom(x, y, z, vx, vz) { this.flash(x, y + 0.6, z, 4.5, [1.6, 0.8, 0.3], 0.22); this.ring(x, y, z, 0.6, 6, [1.2, 0.6, 0.2], 0.45); this.sparks(x, y + 0.5, z, 0, 0, vx, vz, 26); for (let i = 0; i < 9 * this.k; i++) this.smoke(x + rr(-1, 1), y + rr(0, 0.8), z + rr(-1, 1), vx * 2, vz * 2, i % 2 ? [0.32, 0.3, 0.34] : [1.6, 0.75, 0.2], 1.5); }
  zap(x, y, z, s, c, life = 0.12) { this.sp.emit({ x, y, z, s0: s, s1: s, r: c[0] * 3, gg: c[1] * 3, b: c[2] * 3, a: 1, a1: 0.6, add: 0.7, rot: rr(0, 6.3), cell: SPR.kilat, life, bias: 0.8 }); }
  confetti(x, y, z, n = 60) { const C = ['#ffd400', '#ff2e7e', '#19f0d0', '#ffffff', '#7c4dff'].map(rgb); for (let i = 0; i < n * this.k; i++) { const c = C[i % 5], a = R() * 6.28, v = rr(1, 7); this.sp.emit({ x: x + rr(-3, 3), y: y + rr(0, 2), z: z + rr(-3, 3), vx: Math.cos(a) * v, vy: rr(4, 11), vz: Math.sin(a) * v, g: 7, drag: 1.4, s0: 0.12, s1: 0.12, r: c[0] * 1.6, gg: c[1] * 1.6, b: c[2] * 1.6, a: 1, a1: 0.8, rot: rr(0, 6), vr: rr(-9, 9), cell: SPR.cat, life: rr(1.6, 3.2) }); } }
  begin() { this.sp.begin(); }
  end(dt) { this.sp.update(dt); this.sp.end(); this.skid.flush(); this.trail.flush(); }
  dispose() { this.sp.dispose(); this.skid.dispose(); this.trail.dispose(); }
}
export { SPR, rr };
