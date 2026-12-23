// Satu pembalap di layar: data fisik + model mobil + semua efek yang menempel padanya.
import { THREE, U } from '../gfx/common.js';
import { CarModel } from '../car/car.js';
import { clamp, damp, wrapPi } from '../../../shared/mathx.js';
import { locate, pointAt } from '../../../shared/track.js';
import { flagsOf, F } from '../../../shared/proto.js';
import { makeCar, placeCar, tuneCar } from '../../../shared/physics.js';
import { CREWMATE } from '../../../shared/crew.js';
import { SPR, rgb, rr } from './fx.js';

const L = {}, P = {}, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), q0 = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), D3 = { x: 0, y: 0, z: 0 };
export class Racer {
  constructor(race, d, me, q) {
    Object.assign(this, d); this.me = me; this.race = race; const T = race.T; this.crewInfo = CREWMATE[d.crew]; this.crewColor = this.crewInfo.color; this.nc = d.neon ? rgb(d.neon) : [0.8, 0.82, 0.9]; this.smokeC = d.neon ? this.nc.map((v) => 0.32 + v * 0.95) : [0.86, 0.88, 0.94];
    this.c = makeCar(tuneCar(d.car, d.crew)); const g = T.grid[d.grid]; placeCar(this.c, T, g.i, g.lat); this.err = [0, 0, 0, 0]; this.lap = 1; this.rank = d.grid + 1; this.prog = -g.back; this.fin = null; this.done = false; this.camD = 20; this.up = new THREE.Vector3(0, 1, 0); this.spinT = 9; this.spinD = 1; this.quat = new THREE.Quaternion(); this.pv = 0; this.heave = 0; this.squash = 0; this.flags = 0; this.slipV = 0; this.airT = 0; this.wallT = 0; this.tilt = 0;
    this.model = new CarModel({ car: d.car, color: d.color, neon: d.neon, livery: d.livery, plate: d.plate }, { size: me ? (q.name === 'rendah' ? 1024 : 2048) : q.dens < 0.8 ? 512 : 1024, lod: me ? (q.name === 'rendah' ? 1 : 2) : q.name === 'rendah' ? 0.5 : 1, heads: q.heads, shadow: q.shadow, aniso: Math.min(8, q.aniso), low: !me && q.dens < 0.8 });
    race.world.scene.add(this.model.root); this.pipes = this.model.mesh.geometry.userData.pipes; this.model.root.updateMatrixWorld(true); this.model.lamps('head'); this.model.lamps('tail');
  }
  get flagsNow() { return this.me ? flagsOf(this.c) : this.flags; }

  // Data posisi baru dari jaringan (mobil lain).
  snap(r, time) {
    this.lap = r.lap; this.rank = r.rank; this.prog = r.prog; this.done = !!(r.flags & F.DONE); if (this.me) return; const c = this.c, had = !!this.s; const px = c.x, py = c.y, pz = c.z, ph = c.yaw; const s = (this.s ||= {}); Object.assign(s, r); s.t = time - r.age; this.flags = r.flags; this.predict(this.race.now, D);
    if (had) { this.err[0] = px - D.x; this.err[1] = py - D.y; this.err[2] = pz - D.z; this.err[3] = wrapPi(ph - D.yaw); if (Math.hypot(this.err[0], this.err[2]) > 14) this.err.fill(0); }
    const f = c.fx, fl = r.flags, set = (k, b) => { f[k] = fl & b ? Math.max(f[k], 0.12) : k === 'spin' ? f[k] : 0; }; set('shield', F.SHIELD); set('ghost', F.GHOST); set('ram', F.RAM); set('grip', F.GRIP); set('slow', F.SLOW); set('invert', F.INVERT); set('tilang', F.TILANG); set('tow', F.TOW); set('blind', F.BLIND); set('boost', F.BOOST); if (fl & F.SPIN) f.spin = 0.12; else f.spin = 0; c.nitroOn = !!(fl & F.NITRO); c.brake = fl & F.BRAKE ? 1 : 0; c.drift = fl & F.DRIFT ? Math.sign(r.slip) || 1 : 0; c.beta = Math.abs(r.slip); c.onGround = !(fl & F.AIR); c.gear = r.gear; c.nitro = r.nitro;
  }
  // Perkiraan posisi "sekarang" dari data terakhir: melaju sepanjang busur.
  predict(now, o) { const s = this.s, e = clamp((now - s.t) / 1000, 0, 0.32), w = s.flags & F.SPIN ? 0 : s.yawRate, a = w * e * 0.5, ca = Math.cos(a), sa = Math.sin(a), vx = s.vx * ca + s.vz * sa, vz = s.vz * ca - s.vx * sa; o.x = s.x + vx * e; o.z = s.z + vz * e; o.y = s.y + s.vy * e; o.yaw = s.yaw + w * e; const a2 = w * e, c2 = Math.cos(a2), s2 = Math.sin(a2); o.vx = s.vx * c2 + s.vz * s2; o.vz = s.vz * c2 - s.vx * s2; return o; }
  remote(dt, now) {
    const c = this.c, T = this.race.T; if (!this.s) return; this.predict(now, D); const k = Math.exp(-8 * dt), e = this.err; for (let i = 0; i < 4; i++) e[i] *= k; const v0 = c.vf; c.x = D.x + e[0]; c.z = D.z + e[2]; c.yaw = wrapPi(D.yaw + e[3]); c.vx = D.vx; c.vz = D.vz; c.vy = this.s.vy; c.steer = damp(c.steer, this.s.steer, 12, dt); c.rpm = damp(c.rpm, this.s.rpm, 14, dt); locate(T, c.x, c.z, c.idx, L); c.idx = L.i; c.s = L.s; c.lat = L.lat; c.slope = L.slope; c.bank = L.bank; c.hd = L.hd; c.groundY = L.y; c.y = c.onGround ? damp(c.y, L.y, 30, dt) : Math.max(L.y, D.y + e[1]); if (Math.abs(c.y - L.y) > 6) c.y = L.y;
    c.speed = Math.hypot(c.vx, c.vz); c.vf = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw); c.yawRate = this.s.yawRate; c.aLat = damp(c.aLat, -c.yawRate * c.vf, 8, dt); c.aLong = damp(c.aLong, clamp((c.vf - v0) / Math.max(dt, 0.004), -30, 20), 5, dt); c.throttle = c.aLong > 0.3 ? 1 : 0.3;
  }
  hit(type, d) { if (type === 'spin') { this.spinT = 0; this.spinD = d * this.c.P.tough; } }

  // Menempatkan model, lalu memancarkan efek.
  visual(dt, cam, fx, obj) {
    const c = this.c, T = this.race.T, m = this.model, root = m.root, f = c.fx, t = this.race.time, sp = fx.sp, near = this.camD < 90, mid = this.camD < 190;
    va.set(c.x, c.y, c.z); this.camD = va.distanceTo(cam.position);
    // kemiringan mobil mengikuti permukaan; di udara hidungnya perlahan turun
    const i = c.idx; if (c.onGround) { Y.set(-T.tx[i] * c.slope - T.rx[i] * c.bank, 1, -T.tz[i] * c.slope - T.rz[i] * c.bank).normalize(); this.up.lerp(Y, 1 - Math.exp(-16 * dt)).normalize(); this.airT = 0; } else { this.airT += dt; Y.set(c.vx, 0, c.vz).normalize().multiplyScalar(clamp(-c.vy * 0.022, -0.22, 0.3)); Y.y = 1; this.up.lerp(Y.normalize(), 1 - Math.exp(-2.6 * dt)).normalize(); }
    this.spinT += dt; let ya = c.yaw; if (this.me) ya += c.spinA; else if (this.spinT < this.spinD) ya += (this.spinT / this.spinD) ** 0.7 * Math.PI * 4; Z.set(Math.sin(ya), 0, Math.cos(ya)); Z.addScaledVector(this.up, -Z.dot(this.up)).normalize(); X.crossVectors(this.up, Z); M.makeBasis(X, this.up, Z); root.quaternion.setFromRotationMatrix(M); if (c.landed > 2) this.squash = Math.min(0.11, c.landed * 0.012); this.squash = damp(this.squash, 0, 9, dt); root.position.set(c.x, c.y, c.z);
    // mobil yang terbang: jarak roda ke bodi sedikit bertambah
    this.slipV = damp(this.slipV, c.drift ? 12 : f.spin > 0 ? 6 : c.throttle > 0.5 && c.speed < 9 && c.speed > 0.5 ? 9 : 0, 10, dt); m.update(dt, { vf: c.vf, steer: -c.steer + (c.drift ? c.drift * c.beta * 1.1 : 0), aLat: c.aLat, aLong: c.aLong, brake: c.brake > 0.1, slip: this.slipV, heave: -this.squash + (c.onGround ? 0 : 0.045) }, { s: c.s, y: c.groundY ?? c.y, lat: c.lat, hd: ya - T.hd[i] });
    root.updateMatrixWorld(true); const gh = f.ghost > 0 ? (this.me ? 0.45 : 0.72) : 0; if (gh !== this.gh) { m.ghost(gh); this.gh = gh; }
    const flv = m.pm.uniforms.uFl.value; if (f.slow > 0) { const b = Math.random() < 0.3 ? 1.6 : 0.15; flv.setRGB(0.1 * b, 0.5 * b, 1.4 * b); } else if (f.tilang > 0) { const b = (t * 4) % 1 < 0.5; flv.setRGB(b ? 1.1 : 0, 0, b ? 0 : 1.2); } else if (f.boost > 0 || c.nitroOn) flv.setRGB(0.10, 0.05, 0.01); else flv.setRGB(0, 0, 0); m.pm.uniforms.uHl.value = f.slow > 0 ? (Math.random() < 0.5 ? 0 : 0.3) : 1;
    if (!mid) return; const fwx = Math.sin(ya), fwz = Math.cos(ya), wet = U.uWet.value > 0.25, sd = Math.sin(ya), cd = Math.cos(ya), id = this.rid; const wp = (k, o) => { const s = k % 2 ? -1 : 1, r = k > 1; va.set(s * m.wx[r ? 1 : 0], 0.02, (r ? -1 : 1) * m.zf).applyMatrix4(root.matrixWorld); o.x = va.x; o.y = va.y; o.z = va.z; return o; };
    // lampu: kilau lensa mengarah ke kamera
    const cx = cam.position.x - c.x, cz = cam.position.z - c.z, cl = Math.hypot(cx, cz) || 1, face = (cx * fwx + cz * fwz) / cl;
    if (this.race.mode !== 'hood' || !this.me) {
      if (!m.lw) m.lw = { h: [], t: [] }; m.lw.h.length = m.lw.t.length = 0; m.lamps('head', m.lw.h); m.lamps('tail', m.lw.t); const hl = m.pm.uniforms.uHl.value; if (face > 0.12) for (const p of m.lw.h) { const nr = clamp((this.camD - 3) / 16, 0.1, 1), k = face * face * hl * nr; sp.push(p.x, p.y, p.z, 0.5 + 0.6 * nr + this.camD * 0.012, SPR.flare, 2.2 * k, 2.1 * k, 1.9 * k, 0.85, 1, 0, 0.45); }
      if (face < -0.05) { const b = 0.35 + m.brake * 1.5, nr = clamp((this.camD - 4) / 14, 0.12, 1), k = -face * nr; for (const p of m.lw.t) sp.push(p.x, p.y, p.z, (0.26 + 0.16 * nr + m.brake * 0.3) * (1 + this.camD * 0.008), SPR.glow, 2.4 * b * k, 0.1 * b * k, 0.14 * b * k, 0.62, 1, 0, 0.25); if (c.speed > 34 && !c.fx.ghost) m.lw.t.forEach((p, j) => { if (j > 3) return; const a = clamp((c.speed - 34) / 40, 0, 1) * (0.35 + m.brake * 0.5); fx.trail.add(`t${id}${j}`, p.x, p.y + 0.022, p.z, p.x, p.y - 0.022, p.z, 2.0, 0.07, 0.12, a, 0.7); }); }
    }
    // api nitro
    const nit = c.nitroOn || f.boost > 0, tw = f.tow > 0; if ((nit || f.pad > 0) && near) { const cc = f.boost > 0 ? [1, 0.42, 0.08] : nit ? [this.nc[0] * 0.5 + 0.2, this.nc[1] * 0.5 + 0.3, this.nc[2] * 0.5 + 0.55] : [0.1, 0.9, 0.8]; D3.x = -fwx; D3.z = -fwz; for (const p of this.pipes) { va.set(...p).applyMatrix4(root.matrixWorld); fx.flame(va, D3, cc, nit ? 1 : 0.6, c.vx, c.vz); } }
    if (nit || tw || f.ram > 0) { const w = m.S.W / 2000 - 0.12, cc = f.ram > 0 ? [1.6, 0.12, 0.1] : f.boost > 0 ? [1.8, 0.7, 0.15] : this.nc; for (const s of [-1, 1]) { va.set(s * w, 0.34, -m.zf - 0.75).applyMatrix4(root.matrixWorld); fx.trail.add(`n${id}${s}`, va.x, va.y + 0.05, va.z, va.x, va.y - 0.05, va.z, cc[0] * 1.6, cc[1] * 1.6, cc[2] * 1.6, 0.8, 0.6); } }
    // asap ban + bekas ban
    const slide = c.onGround && ((c.drift && c.speed > 9) || (f.spin > 0 && c.speed > 4) || (c.brake > 0.5 && c.speed > 26 && c.speed < 70 && this.me) || (this.race.phase === 'race' && c.throttle > 0.8 && c.speed < 8 && c.speed > 0.8)), dirt = Math.abs(c.lat) > T.hw[i] - 0.3 || fx.dirt; const amt = c.drift ? clamp(c.beta / 0.5, 0.35, 1.2) : 0.7;
    if (slide) { const front = f.spin > 0; for (let k = front ? 0 : 2; k < 4; k++) { wp(k, P); fx.skid.add(`${id}${k}`, P.x - cd * 0.12, P.y + 0.012, P.z + sd * 0.12, P.x + cd * 0.12, P.y + 0.012, P.z - sd * 0.12, 0.004, 0.004, 0.005, (wet ? 0.35 : 0.62) * amt); if (near) for (let n = fx.rate(`s${id}${k}`, (this.me ? 26 : 13) * amt, dt); n > 0; n--) fx.smoke(P.x, P.y, P.z, c.vx, c.vz, c.drift || f.spin > 0 ? this.smokeC : null, this.me ? 1 : 0.95); } }
    if (c.drift && c.driftT > 0.75 && near) { const lv = c.driftT > 2.6 ? [1.4, 0.2, 0.7] : [0.2, 1.1, 1.0]; for (const k of [2, 3]) { wp(k, P); fx.trail.add(`d${id}${k}`, P.x - cd * 0.1, P.y + 0.04, P.z + sd * 0.1, P.x + cd * 0.1, P.y + 0.04, P.z - sd * 0.1, lv[0] * 1.6, lv[1] * 1.6, lv[2] * 1.6, 0.75, 0.5); if (this.me && Math.random() < 0.35) fx.sparks(P.x, P.y + 0.05, P.z, -fwx, -fwz, c.vx * 0.5, c.vz * 0.5, 1, [lv[0] * 5, lv[1] * 5, lv[2] * 5]); } }
    if (c.speed > 15 && c.onGround && near) { for (const k of [2, 3]) { if (wet) for (let n = fx.rate(`w${id}${k}`, clamp(c.speed, 0, 80) * (this.me ? 0.42 : 0.3), dt); n > 0; n--) { wp(k, P); fx.spray(P.x, P.y, P.z, c.vx, c.vz, c.speed); } else if (dirt) for (let n = fx.rate(`w${id}${k}`, clamp(c.speed, 0, 70) * 0.2, dt); n > 0; n--) { wp(k, P); fx.haze(P.x, P.y, P.z, c.vx, c.vz, 0.8, this.race.world.th.dustCol || [0.34, 0.27, 0.2], 1.0); } } }
    // percikan gesekan dinding
    if (this.me && c.wall > 1.2 && near) { this.wallT += dt; const s = -c.wallSide; va.set(s * (m.S.W / 2000), 0.42, 0.9 - Math.random() * 2.2).applyMatrix4(root.matrixWorld); const nx = -T.rx[i] * c.wallSide, nz = -T.rz[i] * c.wallSide; if (c.speed > 6) fx.sparks(va.x, va.y, va.z, nx, nz, c.vx, c.vz, c.wall > 8 ? 9 : 2); } else if (!this.me && mid && Math.abs(c.lat) > T.lim[i] - 0.06 && c.speed > 12 && Math.random() < 0.5) { va.set(-Math.sign(c.lat) * (m.S.W / 2000), 0.4, 0.6 - Math.random() * 1.6).applyMatrix4(root.matrixWorld); fx.sparks(va.x, va.y, va.z, -T.rx[i] * Math.sign(c.lat), -T.rz[i] * Math.sign(c.lat), c.vx, c.vz, 1); }
    // tekstur coretan: sayap saat melompat, mahkota di atas pemimpin
    const y = c.y + m.S.H / 1000; if (!c.onGround && this.airT > 0.22) { const k = clamp((this.airT - 0.22) * 6, 0, 1), fl = Math.sin(t * 16) * 0.22; for (const s of [-1, 1]) { va.set(s * (m.S.W / 2000 + 0.75 * k), 0.95 + fl * 0.4, -0.2).applyMatrix4(root.matrixWorld); const camR = (cam.position.x - c.x) * cd - (cam.position.z - c.z) * sd; void camR; sp.push(va.x, va.y, va.z, 0.95 * k, SPR.sayap, 1.5, 1.45, 1.1, 1, 0, (s * (Math.sign(-face) || 1) > 0 ? 0 : Math.PI) + fl * s, 0.5); } }
    if (this.rank === 1 && this.race.phase === 'race' && this.race.racers.length > 1 && !(this.me && this.race.mode === 'hood')) sp.push(c.x, y + 0.62 + Math.sin(t * 3) * 0.05, c.z, 0.42, SPR.mahkota, 1.7, 1.25, 0.05, 0.95, 0, Math.floor(t * 5) % 2 ? 0.07 : -0.06, 0.4);
    // efek skill
    const a = this.quat.copy(root.quaternion), ax = (kind, col, k, s = 1) => { va.set(0, 0.62, 0).applyMatrix4(root.matrixWorld); obj.pushAura(va, a, (m.S.W / 2000 + 0.55) * s, 1.05 * s, (m.S.L / 2000 + 0.6) * s, col, kind, k); };
    if (f.shield > 0) ax(0, [0.1, 0.94, 0.82], Math.min(1, f.shield * 4) * 0.9); if (f.ram > 0) ax(1, [1.6, 0.1, 0.06], 1); if (f.ghost > 0) ax(2, [0.72, 0.77, 1], 0.7); if (f.slow > 0) { ax(3, [0.2, 0.7, 1.6], 1); if (Math.random() < 0.4) fx.zap(c.x + rr(-1, 1), c.y + rr(0.4, 1.6), c.z + rr(-1, 1), rr(0.3, 0.6), [0.2, 0.7, 1.4]); } if (f.grip > 0) ax(4, [1.4, 0.4, 1.1], 0.8);
    if (f.invert > 0) for (let k = 0; k < 4; k++) { const an = t * 4 + k * 1.571; sp.push(c.x + Math.cos(an) * 0.95, y + 0.45 + Math.sin(t * 6 + k) * 0.08, c.z + Math.sin(an) * 0.95, 0.24, SPR.bintang, 1.3, 0.55, 2.6, 1, 0.3, t * 3, 0.3); }
    if (f.blind > 0 && !this.me) for (let k = 0; k < 3; k++) { va.set((k - 1) * 0.42, 1.12, 0.5 + (k % 2) * 0.15).applyMatrix4(root.matrixWorld); const cc = [[1.8, 0.15, 0.6], [0.1, 1.4, 1.2], [1.8, 1.3, 0]][k]; sp.push(va.x, va.y, va.z, 0.42, SPR.cat, ...cc, 0.95, 0.1, k * 1.7, 0.3); }
    if (f.tilang > 0) { const b = (t * 4) % 1 < 0.5; sp.push(c.x, y + 0.2, c.z, 1.6, SPR.glow, b ? 3 : 0.1, 0.1, b ? 0.1 : 3.4, 0.8, 1); }
    // nama di atas mobil lawan
    if (!this.me && this.camD > 5 && this.camD < 130 && this.race.showTags) obj.labels.put('n' + this.rid, c.x, y + (this.rank === 1 ? 1.25 : 0.72), c.z, clamp(this.camD * 0.021, 0.34, 1.5), clamp((130 - this.camD) / 25, 0, 1) * (this.camD < 9 ? (this.camD - 5) / 4 : 1));
  }
  dispose() { this.model.dispose(); }
}
const D = {};
