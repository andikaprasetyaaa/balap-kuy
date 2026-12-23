// Velg, ban, cakram, dan kaliper. Keempat roda jadi satu mesh; putarannya dihitung di vertex shader.
import { THREE, mat, FOG, LAMPS, PROBE } from '../gfx/common.js';

const TAU = 6.28319;
// Tiap gaya velg = daftar batang [sudut awal, sudut akhir, r awal, r akhir, lebar awal, lebar akhir] (r relatif terhadap velg).
const STYLES = {
  six: () => ring(6, (a) => [[a, a, 0.14, 0.95, 0.30, 0.24]]),
  five: () => ring(5, (a) => [[a, a, 0.14, 0.95, 0.36, 0.30]]),
  seven: () => ring(7, (a) => [[a, a, 0.14, 0.95, 0.20, 0.17]]),
  ten: () => ring(10, (a) => [[a, a, 0.14, 0.95, 0.13, 0.11]]),
  watanabe: () => ring(8, (a) => [[a, a, 0.12, 0.9, 0.17, 0.15]]),
  mesh: () => ring(12, (a) => [[a, a + 0.26, 0.2, 0.95, 0.07, 0.06], [a, a - 0.26, 0.2, 0.95, 0.07, 0.06]]),
  split: () => ring(5, (a) => [[a, a + 0.17, 0.14, 0.95, 0.15, 0.12], [a, a - 0.17, 0.14, 0.95, 0.15, 0.12]]),
  twin10: () => ring(10, (a) => [[a + 0.03, a + 0.11, 0.14, 0.95, 0.08, 0.07], [a - 0.03, a - 0.11, 0.14, 0.95, 0.08, 0.07]]),
  ypsilon: () => ring(6, (a) => [[a, a, 0.12, 0.55, 0.17, 0.13], [a, a + 0.24, 0.5, 0.95, 0.11, 0.09], [a, a - 0.24, 0.5, 0.95, 0.11, 0.09]]),
  star: () => ring(5, (a) => [[a, a + 0.32, 0.14, 0.95, 0.12, 0.08], [a, a - 0.32, 0.14, 0.95, 0.12, 0.08], [a + 0.18, a + 0.03, 0.55, 0.95, 0.07, 0.06], [a - 0.18, a - 0.03, 0.55, 0.95, 0.07, 0.06]]),
  magnum: () => ring(5, (a) => [[a, a, 0.16, 0.9, 0.42, 0.34]]),
};
const ring = (n, f) => { const o = []; for (let i = 0; i < n; i++) o.push(...f((i / n) * TAU)); return o; };
const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

export function wheelGeometry(S, caliper = '#c8141c', low = false) {
  const P = [], N = [], C = [], W = [], I = [], r = S.r / 1000, tw = S.tw / 1000, hw = tw / 2, R = r * (S.r > 340 ? 0.775 : S.r < 305 ? 0.69 : 0.735), seg = low ? 14 : 30;
  const metal = lin(S.rimC), lipc = lin(S.rim === 'magnum' || S.rim === 'watanabe' || S.rim === 'mesh' ? '#cfd4da' : S.rimC), tire = [0.012, 0.012, 0.013];
  const V = (x, y, z, nx, ny, nz, c, g, w) => { P.push(x, y, z); N.push(nx, ny, nz); C.push(c[0], c[1], c[2], g); W.push(w); return P.length / 3 - 1; };
  const tri = (a, b, c, s) => (s > 0 ? I.push(a, b, c) : I.push(a, c, b));
  for (let w = 0; w < 4; w++) {
    const s = w % 2 ? -1 : 1; // 0,2 = sisi +x (kiri); 1,3 = sisi -x
    const lathe = (prof, col, g, wi = w) => { // prof: [x keluar, radius]
      for (let j = 0; j < prof.length - 1; j++) { const [x0, r0] = prof[j], [x1, r1] = prof[j + 1], dx = x1 - x0, dr = r1 - r0, l = Math.hypot(dx, dr) || 1, nx = dr / l, nr = -dx / l; let pv = null; for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU, c = Math.cos(a), t = Math.sin(a), u = V(s * x0, r0 * c, r0 * t, s * nx, nr * c, nr * t, col, g, wi), v = V(s * x1, r1 * c, r1 * t, s * nx, nr * c, nr * t, col, g, wi); if (pv) { tri(pv[0], u, pv[1], -s); tri(u, v, pv[1], -s); } pv = [u, v]; } }
    };
    lathe([[hw * 0.86, R * 0.99], [hw * 1.02, R + 0.012], [hw * 1.05, (R + r) / 2], [hw * 0.94, r - 0.018], [hw * 0.7, r - 0.002], [-hw * 0.7, r - 0.002], [-hw * 0.94, r - 0.018], [-hw * 1.02, R + 0.01]].map(([x, q]) => [x, q]), tire, 0.12);
    lathe([[-hw * 0.95, R * 0.95], [-hw * 0.2, R * 0.86], [hw * 0.5, R * 0.9], [hw * 0.84, R * 0.93]], metal.map((v) => v * 0.45), 0.5);
    lathe([[hw * 0.84, R * 0.93], [hw * 0.98, R * 0.965], [hw * 1.0, R * 1.0], [hw * 0.86, R * 0.995]], lipc, 0.9);
    // batang velg
    const deep = 0.055 + (S.rim === 'mesh' || S.rim === 'magnum' ? 0.03 : 0), fx = (q) => hw * 0.93 - deep * Math.pow(1 - Math.min(1, q), 1.3) * 1.2 - (q > 0.9 ? 0.0 : 0), th = 0.03, ns = low ? 2 : 4;
    for (const [a0, a1, q0, q1, w0, w1] of STYLES[S.rim]()) {
      let pv = null;
      for (let k = 0; k <= ns; k++) {
        const t = k / ns, q = q0 + (q1 - q0) * t, a = a0 + (a1 - a0) * t, wd = (w0 + (w1 - w0) * t) * R * 0.5 * (S.rim === 'magnum' ? 1 - 0.35 * Math.sin(t * 3.1) : 1), x = fx(q), c = Math.cos(a), si = Math.sin(a), py = c * q * R, pz = si * q * R, ty = -si, tz = c, ch = wd * 0.72;
        const u = [V(s * (x - th), py - ty * wd, pz - tz * wd, 0, -ty, -tz, metal, 0.7, w), V(s * (x - 0.006), py - ty * wd, pz - tz * wd, s * 0.5, -ty * 0.86, -tz * 0.86, metal, 0.85, w), V(s * x, py - ty * ch, pz - tz * ch, s, 0, 0, metal, 0.85, w), V(s * x, py + ty * ch, pz + tz * ch, s, 0, 0, metal, 0.85, w), V(s * (x - 0.006), py + ty * wd, pz + tz * wd, s * 0.5, ty * 0.86, tz * 0.86, metal, 0.85, w), V(s * (x - th), py + ty * wd, pz + tz * wd, 0, ty, tz, metal, 0.7, w)];
        if (pv) for (let j = 0; j < 5; j++) { tri(pv[j], pv[j + 1], u[j], s); tri(pv[j + 1], u[j + 1], u[j], s); } pv = u;
      }
    }
    const hx = fx(0.1) + 0.012; lathe([[hx - 0.05, R * 0.21], [hx - 0.006, R * 0.2], [hx, R * 0.17], [hx, 0.0001]], S.rim === 'ypsilon' ? lin('#c8141c') : metal, 0.9);
    lathe([[-0.02, R * 0.74], [0.012, R * 0.74], [0.012, R * 0.3]], [0.3, 0.3, 0.32], 2, w); // cakram (kilap 2 = bisa membara)
    // kaliper: tidak ikut berputar
    const cc = lin(caliper), a0 = 0.5, a1 = 1.35; let pv = null; for (let k = 0; k <= 4; k++) { const a = a0 + ((a1 - a0) * k) / 4, c = Math.cos(a), t = Math.sin(a) * (w < 2 ? -1 : 1), u = [V(s * 0.05, R * 0.8 * c, R * 0.8 * t, 0, c, t, cc, 0.6, w + 0.5), V(s * 0.055, R * 0.78 * c, R * 0.78 * t, s, 0, 0, cc, 0.6, w + 0.5), V(s * 0.055, R * 0.48 * c, R * 0.48 * t, s, 0, 0, cc, 0.6, w + 0.5)]; if (pv) { const f = s * (w < 2 ? -1 : 1); tri(pv[0], u[0], pv[1], f); tri(u[0], u[1], pv[1], f); tri(pv[1], u[1], pv[2], f); tri(u[1], u[2], pv[2], f); } pv = u; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.4, 0), 3); return g;
}

export function wheelMaterial() {
  return mat({
    side: THREE.DoubleSide,
    uniforms: { uWh: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uSp: { value: new THREE.Vector4() }, uTk: { value: new THREE.Vector4(0, 0, 0, 0) }, uHot: { value: 0 }, uGh: { value: 0 } },
    vs: `attribute vec4 aC; attribute float aW; uniform vec3 uWh[4]; uniform vec4 uSp; varying vec3 vP, vN; varying vec4 vC; varying vec3 vL;
      void main(){ int i = int(aW + 0.01); float fixd = step(0.4, fract(aW)); vec3 p = position, n = normal; float a = (i < 2 ? uSp.x : uSp.y) * (1.0 - fixd); float c = cos(a), s = sin(a); p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz; if (i < 2) { float q = uSp.z; float cq = cos(q), sq = sin(q); p.xz = mat2(cq, -sq, sq, cq) * p.xz; n.xz = mat2(cq, -sq, sq, cq) * n.xz; } vL = position; p += uWh[i]; vec4 w = modelMatrix * vec4(p, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * n; vC = aC; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `varying vec3 vP, vN, vL; varying vec4 vC; uniform vec4 uTk; uniform float uHot, uGh; ${FOG} ${LAMPS} ${PROBE}
      void main(){ if (uGh > 0.0 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00583)))) < uGh) discard;
        vec3 V = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, V) < 0.0) n = -n; float g = min(vC.a, 1.0); float sh = sin(uTk.w), ch = cos(uTk.w); vec3 nt = vec3(n.x * sh + n.z * ch, n.y, -n.x * ch + n.z * sh); vec3 tp = vec3(uTk.x, vP.y - uTk.y, uTk.z);
        vec3 l = ambient(n) + uSunCol * max(dot(n, uSunDir), 0.0) * 0.8 + lampDiffuse(tp, nt); vec3 R = reflect(-V, n); float F = pow(1.0 - max(dot(n, V), 0.0), 4.0); vec3 c = vC.rgb * l * (1.0 - g * 0.55); c += probe(R, mix(6.0, 2.0, g)) * mix(vec3(0.02 + 0.1 * F), vC.rgb * (0.7 + 0.5 * F), step(0.3, g)) * g;
        if (vC.a > 1.5) c += vec3(1.0, 0.22, 0.04) * uHot * 2.6; gl_FragColor = vec4(applyFog(c, vP), 1.0); }`,
  });
}
