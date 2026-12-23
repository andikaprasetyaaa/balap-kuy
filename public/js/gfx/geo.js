// Perakit geometri statis: banyak bentuk kecil digabung jadi satu mesh supaya hemat draw call.
import { THREE, mat, FOG, LAMPS, HEAD, SHADOW, NOISE } from './common.js';

const C = new THREE.Color();
const lin = (hex) => { C.set(hex); return [C.r, C.g, C.b]; };

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; this.m = new THREE.Matrix4(); this.nm = new THREE.Matrix3(); this.stack = []; this.setTrack(null); this.v3 = new THREE.Vector3(); }
  // Bingkai lintasan membuat lampu jalan ikut menerangi benda di sekitarnya.
  setTrack(T, i = 0) { this.tk = T ? { s: i * T.ds, x: T.x[i], y: T.y[i], z: T.z[i], tx: T.tx[i], tz: T.tz[i], rx: T.rx[i], rz: T.rz[i], hd: T.hd[i] } : null; return this; }
  at(x, y, z, ry = 0, rx = 0, rz = 0, s = 1) { this.m.compose(this.v3.set(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)); return this; }
  push() { this.stack.push(this.m.clone()); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  local(x, y, z, ry = 0, rx = 0, rz = 0) { this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); return this; }
  get count() { return this.p.length / 3; }

  vert(x, y, z, nx, ny, nz, c, e) {
    const v = this.v3.set(x, y, z).applyMatrix4(this.m), t = this.tk;
    this.p.push(v.x, v.y, v.z);
    if (t) { const dx = v.x - t.x, dz = v.z - t.z; this.k.push(t.s + dx * t.tx + dz * t.tz, v.y - t.y, dx * t.rx + dz * t.rz, t.hd); } else this.k.push(0, 999, 0, 0);
    v.set(nx, ny, nz).transformDirection(this.m); this.n.push(v.x, v.y, v.z);
    this.c.push(c[0], c[1], c[2], e);
    return this.p.length / 3 - 1;
  }
  quad(a, b, c, d, col, e = 0) { // titik berlawanan arah jarum jam
    col = typeof col === 'string' ? lin(col) : col;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const o = [a, b, c, d].map((q) => this.vert(q[0], q[1], q[2], nx, ny, nz, col, e))[0];
    this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); return this;
  }
  // Kotak dengan pusat alas di (0,0,0). e = pancaran cahaya.
  box(w, h, d, col, e = 0, y0 = 0, skip = '') {
    const x = w / 2, z = d / 2, a = y0, b = y0 + h; col = typeof col === 'string' ? lin(col) : col;
    if (!skip.includes('f')) this.quad([-x, a, z], [x, a, z], [x, b, z], [-x, b, z], col, e);
    if (!skip.includes('b')) this.quad([x, a, -z], [-x, a, -z], [-x, b, -z], [x, b, -z], col, e);
    if (!skip.includes('r')) this.quad([x, a, z], [x, a, -z], [x, b, -z], [x, b, z], col, e);
    if (!skip.includes('l')) this.quad([-x, a, -z], [-x, a, z], [-x, b, z], [-x, b, -z], col, e);
    if (!skip.includes('t')) this.quad([-x, b, z], [x, b, z], [x, b, -z], [-x, b, -z], col, e);
    if (!skip.includes('d')) this.quad([-x, a, -z], [x, a, -z], [x, a, z], [-x, a, z], col, e);
    return this;
  }
  // Putaran profil [[r,y],...] mengelilingi sumbu y.
  lathe(prof, seg, col, e = 0, flat = false) {
    col = typeof col === 'string' ? lin(col) : col;
    const at = (r, y, a) => [Math.sin(a) * r, y, Math.cos(a) * r];
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1, ny = -dr / l, nr = dy / l;
      if (flat) { for (let k = 0; k < seg; k++) { const a = (k / seg) * 6.2832, b = ((k + 1) / seg) * 6.2832; this.quad(at(r0, y0, a), at(r0, y0, b), at(r1, y1, b), at(r1, y1, a), col, e); } continue; }
      const o = this.count;
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * 6.2832, s = Math.sin(a), c = Math.cos(a); this.vert(s * r0, y0, c * r0, s * nr, ny, c * nr, col, e); this.vert(s * r1, y1, c * r1, s * nr, ny, c * nr, col, e); }
      for (let k = 0; k < seg; k++) { const q = o + k * 2; this.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    return this;
  }
  cyl(r0, r1, h, seg, col, e = 0, y0 = 0) { return this.lathe([[r0, y0], [r1, y0 + h]], seg, col, e); }
  // Batang antara dua titik.
  bar(a, b, r, col, e = 0, seg = 5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d);
    this.push(); this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...a), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0] / L, d[1] / L, d[2] / L)), new THREE.Vector3(1, 1, 1)));
    this.cyl(r, r, L, seg, col, e); return this.pop();
  }
  // Kabel melengkung sebagai pita tipis berpotongan silang.
  cable(a, b, sag, r, col, e = 0, n = 8) {
    let p = a;
    for (let k = 1; k <= n; k++) {
      const t = k / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
      this.quad([p[0], p[1] - r, p[2]], [q[0], q[1] - r, q[2]], [q[0], q[1] + r, q[2]], [p[0], p[1] + r, p[2]], col, e);
      p = q;
    }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4));
    g.setAttribute('aTk', new THREE.Float32BufferAttribute(this.k, 4));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const PV = /* glsl */`
attribute vec4 aCol, aTk; varying vec3 vP, vN; varying vec4 vC, vT;
#ifdef SWAY
uniform float uTime;
#endif
void main(){
  vec4 w = vec4(position, 1.0); vec3 n = normal;
  #ifdef USE_INSTANCING
    w = instanceMatrix * w; n = mat3(instanceMatrix) * n;
  #endif
  w = modelMatrix * w; vN = normalize(mat3(modelMatrix) * n);
  #ifdef SWAY
    float k = aCol.a < 0.0 ? -aCol.a : 0.0; w.xz += vec2(sin(uTime * 1.7 + w.x * 0.21 + w.z * 0.13), cos(uTime * 1.3 + w.z * 0.2)) * k;
  #endif
  vP = w.xyz; vC = aCol; vT = aTk;
  #ifdef USE_INSTANCING_COLOR
    vC.rgb *= instanceColor;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w; }`;

export function propMaterial({ sway = false, double = false, shadow = false, blink = false } = {}) {
  return mat({
    vs: PV, side: double ? THREE.DoubleSide : THREE.FrontSide,
    defines: { ...(sway && { SWAY: 1 }), ...(shadow && { USE_SHADOW: 1 }) },
    fs: /* glsl */`
      varying vec3 vP, vN; varying vec4 vC, vT; ${FOG} ${LAMPS} ${HEAD} ${SHADOW} ${NOISE}
      void main(){
        vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 lit = ambient(n) + uSunCol * max(dot(n, uSunDir), 0.0) * shadowAt(vP) + headLight(vP, n);
        if (vT.y < 40.0) { float s = sin(vT.w), c = cos(vT.w); lit += lampDiffuse(vT.xyz, vec3(n.x * s + n.z * c, n.y, -n.x * c + n.z * s)); }
        float grime = 0.82 + 0.3 * vnoise(vP.xz * 0.7 + vP.y * 0.9);
        float e = max(vC.a, 0.0);
        vec3 col = vC.rgb * lit * grime + vC.rgb * e;
        gl_FragColor = vec4(applyFog(col, vP), 1.0); }`,
  });
}
export { lin };
