// Perakit benda kecil/figur dari bentuk dasar, dengan pencahayaan ala mainan vinil + garis tepi komik.
import { THREE, mat, FOG } from './common.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
export const xf = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));

export class Toy {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.ix = []; this.stack = [new THREE.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(m) { this.stack.push(this.top.clone().multiply(m)); return this; }
  pop() { this.stack.pop(); return this; }
  // emis = pancaran cahaya, gloss 0..1
  add(geo, m, color, emis = 0, gloss = 0.3) {
    const t = this.top.clone().multiply(m || M.identity()), nm = new THREE.Matrix3().getNormalMatrix(t), P = geo.attributes.position, N = geo.attributes.normal, o = this.p.length / 3, c = new THREE.Color(color), flip = t.determinant() < 0;
    for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(t); this.p.push(V.x, V.y, V.z); S.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(S.x, S.y, S.z); this.c.push(c.r, c.g, c.b); this.g.push(emis, gloss); }
    const I = geo.index; const cnt = I ? I.count : P.count; for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; if (flip) this.ix.push(o + a, o + d, o + b); else this.ix.push(o + a, o + b, o + d); }
    geo.dispose(); return this;
  }
  box(w, h, d, m, c, e, g) { return this.add(new THREE.BoxGeometry(w, h, d), m, c, e, g); }
  // Kotak bersudut bulat (superelips) supaya siluet lebih empuk.
  soft(w, h, d, m, c, e, g, k = 5, seg = 14) { const q = new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4)), P = q.attributes.position, N = q.attributes.normal, f = (v) => Math.sign(v) * Math.abs(v) ** (2 / k); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = (Math.abs(x) ** k + Math.abs(y) ** k + Math.abs(z) ** k) ** (-1 / k), X = x * r, Y = y * r, Z = z * r; P.setXYZ(i, X * w / 2, Y * h / 2, Z * d / 2); const n = [Math.sign(X) * Math.abs(X) ** (k - 1) / w, Math.sign(Y) * Math.abs(Y) ** (k - 1) / h, Math.sign(Z) * Math.abs(Z) ** (k - 1) / d], l = Math.hypot(...n) || 1; N.setXYZ(i, n[0] / l, n[1] / l, n[2] / l); } void f; return this.add(q, m, c, e, g); }
  ball(r, m, c, e, g, seg = 14) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), m, c, e, g); }
  cyl(r0, r1, h, m, c, e, g, seg = 14, open = false) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1, open), m, c, e, g); }
  cap(r, h, m, c, e, g, seg = 10) { return this.add(new THREE.CapsuleGeometry(r, h, 4, seg), m, c, e, g); }
  tor(r, t, m, c, e, g, arc = 6.2832, seg = 18) { return this.add(new THREE.TorusGeometry(r, t, 7, seg, arc), m, c, e, g); }
  lathe(pts, m, c, e, g, seg = 18) { return this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), seg), m, c, e, g); }
  tube(pts, r, m, c, e, g, seg = 12) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), seg, r, 6), m, c, e, g); }
  geometry() { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); b.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 2)); b.setIndex(this.ix); return b; }
}

// Cahaya komik: bayangan bertingkat halus, cahaya tepi dua warna, kilap kecil.
export function toyMaterial({ rimA = '#ff2e7e', rimB = '#19f0d0', rim = 1, key = [0.35, 0.75, 0.6], world = false, side, defines } = {}) {
  return mat({
    side, defines: { ...(world && { WORLD: 1 }), ...defines }, uniforms: { uRa: { value: new THREE.Color(rimA) }, uRb: { value: new THREE.Color(rimB) }, uRim: { value: rim }, uKey: { value: new THREE.Vector3(...key).normalize() }, uK: { value: 1 }, uFlash: { value: new THREE.Color(0) } },
    vs: '#include <common>\nattribute vec3 color; attribute vec2 aG; varying vec3 vC, vN, vP; varying vec2 vG;\n#include <skinning_pars_vertex>\nvoid main(){ vC = color; vG = aG; vec4 w = modelMatrix * vec4(position, 1.0);\n#ifdef USE_INSTANCING\n w = modelMatrix * instanceMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;\n#else\n vN = mat3(modelMatrix) * normal;\n#endif\n vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `varying vec3 vC, vN, vP; varying vec2 vG; uniform vec3 uRa, uRb, uKey, uFlash; uniform float uRim, uK; ${FOG} void main(){
      vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (!gl_FrontFacing) N = -N; float nl = dot(N, uKey); float s = smoothstep(-0.12, 0.05, nl) * 0.55 + smoothstep(0.38, 0.55, nl) * 0.45;
      #ifdef WORLD
      vec3 l = ambient(N) * 1.4 + uSunCol * max(dot(N, uSunDir), 0.0) + 0.05;
      #else
      vec3 l = mix(vec3(0.20, 0.17, 0.30), vec3(1.10, 1.02, 0.96), s);
      #endif
      vec3 c = vC * l; float f = pow(1.0 - max(dot(N, V), 0.0), 2.6); vec3 R = cross(V, vec3(0.0, 1.0, 0.0)); float sd = dot(N, normalize(R + 1e-5)); c += (uRa * smoothstep(0.1, 0.9, sd) + uRb * smoothstep(0.1, 0.9, -sd)) * f * 1.5 * uRim; vec3 H = normalize(V + uKey); c += pow(max(dot(N, H), 0.0), mix(12.0, 160.0, vG.y)) * vG.y * 0.9; c += vC * vG.x + uFlash;
      #ifdef WORLD
      c = applyFog(c, vP);
      #endif
      gl_FragColor = vec4(c * uK, 1.0); }`,
  });
}
export const outlineMaterial = (w = 0.012, c = '#07070a') => mat({ side: THREE.BackSide, uniforms: { uW: { value: w }, uC: { value: new THREE.Color(c) } }, vs: 'uniform float uW; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); p.xyz += n * uW * clamp(-p.z * 0.32, 0.5, 2.0); gl_Position = projectionMatrix * p; }', fs: 'uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0); }' });
export { Q, E };
