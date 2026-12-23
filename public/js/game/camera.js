// Kamera balapan: kejar, jauh, kap mesin, bumper; plus adegan pembuka dan kamera TV setelah finis.
import { THREE } from '../gfx/common.js';
import { clamp, damp, lerp, smoothstep, wrapPi } from '../../../shared/mathx.js';
import { locate, pointAt } from '../../../shared/track.js';

export const CAMS = ['Kejar', 'Jauh', 'Kap Mesin', 'Bumper'];
const L = {}, P = {}, v = new THREE.Vector3(), w = new THREE.Vector3(), qt = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
export class CamRig {
  constructor(T, far) { this.T = T; this.cam = new THREE.PerspectiveCamera(62, 1, 0.12, far); this.mode = 0; this.h = 0; this.y = 0; this.pitch = 0; this.fov = 62; this.k = 0; this.sh = 0; this.t = 0; this.pull = 0; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.idx = -1; this.first = true; this.lat = 0; this.roll = 0; this.back = 0; }
  shake(a) { this.sh = Math.min(1.4, this.sh + a); }
  snap() { this.first = true; }
  apply(fov) { const c = this.cam, a = c.aspect; /* layar tegak butuh sudut pandang lebih lebar */ const f = a < 1 ? clamp(fov * 1.28, 0, 96) : a > 2 ? fov * 0.94 : fov; if (Math.abs(c.fov - f) > 0.01) { c.fov = f; c.updateProjectionMatrix(); } c.updateMatrixWorld(); }
  jitter(dt, amt) { this.t += dt; const t = this.t, s = amt + this.sh * this.sh * 0.35; this.sh = Math.max(0, this.sh - dt * 2.6); v.set(Math.sin(t * 47) + Math.sin(t * 31.7), Math.sin(t * 53.3) + Math.sin(t * 38.1), Math.sin(t * 41.9)).multiplyScalar(s * 0.12); return v; }
  chase(dt, r, { back = false, reduce = false, out = false } = {}) {
    const c = r.c, T = this.T, sp = c.speed, k = clamp(sp / 78, 0, 1.25), far = this.mode === 1; const root = r.model.root; const boost = c.nitroOn || c.fx.boost > 0 || c.fx.tow > 0 ? 1 : c.fx.pad > 0 || c.fx.kick > 0 ? 0.6 : 0;
    this.pull = damp(this.pull, boost, boost > this.pull ? 7 : 2.4, dt); this.k = damp(this.k, k, 4, dt); const fov = 60 + 17 * smoothstep(0.1, 1.15, this.k) + 11 * this.pull;
    if (this.mode >= 2 && !back && !out) {
      v.set(0, this.mode === 2 ? r.model.S.H / 1000 - 0.18 : 0.52, this.mode === 2 ? 0.12 : r.model.S.L / 2000 - 0.15).applyQuaternion(root.quaternion).add(root.position); this.cam.position.copy(v); if (this.mode === 2) this.cam.position.y += 0.02; this.cam.quaternion.copy(root.quaternion).multiply(qt.setFromAxisAngle(Y, Math.PI)); this.cam.position.add(this.jitter(dt, reduce ? 0 : 0.012 * k + 0.02 * this.pull)); this.fov = damp(this.fov, fov + 8, 6, dt); this.apply(this.fov); this.h = c.yaw; this.first = true; this.cam.near = 0.12; return;
    }
    // arah pandang mengikuti arah laju; saat drift, moncong mobil terlihat menyamping
    let h = sp > 5 && c.vf > 0 ? Math.atan2(c.vx, c.vz) : c.yaw; h += wrapPi(c.yaw - h) * (c.drift ? 0.24 : 0.5); if (c.fx.spin > 0 && sp < 5) h = this.h;
    if (this.first) { this.h = h; this.y = c.y; this.pitch = c.slope; this.first = false; this.idx = c.idx; } this.h += wrapPi(h - this.h) * (1 - Math.exp(-(c.drift ? 5.2 : 7.5) * dt)); this.y = damp(this.y, c.y, c.onGround ? 16 : 9, dt); this.pitch = damp(this.pitch, c.onGround ? c.slope * (Math.cos(this.h - c.hd) >= 0 ? 1 : -1) : clamp(c.vy / Math.max(20, sp), -0.3, 0.3), 5, dt);
    const H = this.h + (back ? Math.PI : 0), D = (far ? 8.2 : 5.35) + 0.75 * this.k + 1.15 * this.pull, hg = (far ? 2.75 : 1.72) + 0.12 * this.k, sh = Math.sin(H), ch = Math.cos(H), pt = back ? -this.pitch : this.pitch; this.lat = damp(this.lat, clamp(c.aLat * 0.012, -0.35, 0.35), 4, dt);
    let x = c.x - sh * D - ch * this.lat * -1, z = c.z - ch * D + sh * this.lat * -1, y = this.y + hg - pt * D * 0.92; locate(T, x, z, c.idx, L, y); const lm = L.lim + 0.75; if (Math.abs(L.lat) > lm) { const o = L.lat - Math.sign(L.lat) * lm; x -= L.rx * o; z -= L.rz * o; } y = Math.max(y, L.y + 0.55); if (T.tunnel[L.i]) y = Math.min(y, L.y + 4.4);
    this.cam.position.set(x, y, z).add(this.jitter(dt, reduce ? 0 : 0.010 * this.k ** 3 + 0.05 * this.pull)); this.look.set(c.x + sh * 4.5, this.y + (far ? 1.0 : 1.12) + pt * 4.5, c.z + ch * 4.5); this.roll = damp(this.roll, reduce ? 0 : clamp(c.aLat * -0.0016, -0.05, 0.05), 4, dt); this.cam.up.set(Math.cos(H) * this.roll, 1, -Math.sin(H) * this.roll); this.cam.lookAt(this.look); this.fov = damp(this.fov, fov, 6, dt); this.apply(this.fov);
  }
  // Adegan pembuka: t = detik menuju GO (negatif sebelum mulai).
  intro(dt, r, t) {
    const T = this.T, c = r.c, s = c.s; this.cam.up.set(0, 1, 0); if (t < -7) { const f = (performance.now() / 1000) * 0.05; const q = pointAt(T, s - 60 + Math.sin(f * 3) * 20, 0, P); this.cam.position.set(q.x, q.y + 11, q.z); this.cam.lookAt(c.x, c.y + 3, c.z); this.apply(58); return; }
    if (t < -3.9) { const f = smoothstep(-5.4, -3.6, t), q = pointAt(T, T.len + 46 - 30 * f, lerp(-6, 1.5, f), P); this.cam.position.set(q.x, q.y + lerp(12, 5.2, f), q.z); pointAt(T, T.len - 14, 0, P); this.cam.lookAt(P.x, P.y + 1.4, P.z); this.apply(52); return; }
    if (t < -2.35) { const f = (t + 3.9) / 1.55, a = c.yaw + lerp(0.75, 0.28, f) , d = lerp(5.4, 4.5, f); this.cam.position.set(c.x + Math.sin(a) * d, c.y + lerp(0.55, 0.85, f), c.z + Math.cos(a) * d); this.cam.lookAt(c.x, c.y + 0.62, c.z); this.apply(38); return; }
    const f = smoothstep(-2.35, -1.1, t); this.first = f < 0.02 || this.first; this.chase(dt, r); if (f < 1) { const a = c.yaw + Math.PI + (1 - f) * 1.3, d = lerp(8.5, 5.4, f); w.set(c.x + Math.sin(a) * d, c.y + lerp(2.9, 1.75, f), c.z + Math.cos(a) * d); this.cam.position.lerp(w, 1 - f * f); this.cam.lookAt(this.look.x, lerp(c.y + 0.9, this.look.y, f), this.look.z); this.cam.updateMatrixWorld(); }
  }
  // Kamera TV: beberapa sudut bergantian mengelilingi mobil.
  tv(dt, r) {
    this.t += dt; const c = r.c, T = this.T, n = Math.floor(this.t / 6.5) % 3, f = (this.t % 6.5) / 6.5; this.cam.up.set(0, 1, 0);
    if (n === 0) { const a = c.yaw + 2.6 + f * 2.2, d = 5.8; this.cam.position.set(c.x + Math.sin(a) * d, c.y + 0.75 + f * 0.8, c.z + Math.cos(a) * d); this.cam.lookAt(c.x, c.y + 0.7, c.z); this.apply(48); } else if (n === 1) { const a = c.yaw - 0.55 + f * 0.3; this.cam.position.set(c.x + Math.sin(a) * 7.4, c.y + 0.5, c.z + Math.cos(a) * 7.4); this.cam.lookAt(c.x, c.y + 0.75, c.z); this.apply(34); } else { const a = c.yaw + Math.PI + Math.sin(f * 3.1) * 0.7; this.cam.position.set(c.x + Math.sin(a) * 9, c.y + 3.4 - f, c.z + Math.cos(a) * 9); this.cam.lookAt(c.x, c.y + 0.9, c.z); this.apply(46); }
    locate(T, this.cam.position.x, this.cam.position.z, c.idx, L); const lm = L.lim + 0.8; if (Math.abs(L.lat) > lm) { const o = L.lat - Math.sign(L.lat) * lm; this.cam.position.x -= L.rx * o; this.cam.position.z -= L.rz * o; } this.cam.position.y = Math.max(this.cam.position.y, L.y + 0.4); this.cam.lookAt(c.x, c.y + 0.75, c.z); this.cam.updateMatrixWorld(); this.first = true;
  }
}
