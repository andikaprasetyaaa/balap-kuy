// Fisika mobil arcade-sim. Dipakai untuk mobil pemain (di browser) dan bot (di server).
// Arah: depan = (sin yaw, cos yaw) pada bidang x,z. Kanan = (-cos yaw, sin yaw). steer +1 = belok kanan.
import { clamp, damp, approach, lerp, wrapPi } from './mathx.js';
import { locate, trackPoint } from './track.js';
import { CAR } from './cars.js';
import { CREWMATE } from './crew.js';

const GRAV = 17;
export const FX = ['boost', 'kick', 'pad', 'shield', 'ghost', 'ram', 'grip', 'slow', 'spin', 'invert', 'blind', 'tilang', 'tow'];

export function tuneCar(carId, crewId) {
  const c = CAR[carId] || CAR.r34, w = (CREWMATE[crewId] || CREWMATE.raka).stat, g = c.game;
  const q = (v) => (v - 50) / 50; // -1..1
  return {
    vTop: (68 + 4.6 * q(g.top)),
    acc: (10.6 + 1.7 * q(g.acc)) * (1 + (w.gas - 5) * 0.009),
    grip: (21.5 + 1.9 * q(g.grip)) * (1 + (w.setir - 5) * 0.007),
    brake: 25 + 2.5 * q(g.grip),
    resp: 8.5 + 1.8 * q(g.grip) + (w.setir - 5) * 0.12,
    turnR: 6.2 + c.real.wb / 1600,
    steerRate: 5.2 + 0.7 * q(g.grip),
    driftTurn: (1.03 + 0.1 * q(g.drift)) * (1 + (w.drift - 5) * 0.012),
    driftHold: 1 - 0.28 * q(g.drift) - (w.drift - 5) * 0.03,
    driftGain: (1 + 0.32 * q(g.drift)) * (1 + (w.drift - 5) * 0.05),
    nitroPow: (0.19 + 0.028 * q(g.nitro)),
    nitroGain: (1 + 0.18 * q(g.nitro)) * (1 + (w.nitro - 5) * 0.045),
    nitroUse: 24 - (w.nitro - 5) * 0.6,
    tough: 1 - (w.mental - 5) * 0.045,
    cool: 1 - (w.mental - 5) * 0.03,
    mass: 0.6 + c.real.kg / 2500,
    red: c.engine.red, gears: c.engine.gears,
  };
}

export function makeCar(P) {
  const fx = {};
  for (const k of FX) fx[k] = 0;
  return {
    P, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, yawRate: 0, steer: 0, throttle: 0, brake: 0,
    onGround: true, air: 0, landed: 0, idx: -1, s: 0, lat: 0, slope: 0, bank: 0, hd: 0,
    drift: 0, beta: 0, driftT: 0, exitT: 0, driftPts: 0, driftEnd: 0,
    nitro: 35, nitroOn: false, draft: 0, speed: 0, vf: 0,
    gear: 1, rpm: 1000, shiftT: 0, shifted: 0, wall: 0, wallSide: 0, aLong: 0, aLat: 0, spinA: 0, spinMax: 0, fx, off: false,
  };
}

export function placeCar(c, T, i, lat, hd) {
  const p = trackPoint(T, i, lat);
  c.x = p.x; c.y = p.y; c.z = p.z; c.yaw = hd ?? T.hd[i];
  c.vx = c.vy = c.vz = c.yawRate = c.steer = 0;
  c.drift = 0; c.beta = 0; c.driftT = 0; c.idx = i; c.onGround = true; c.air = 0; c.gear = 1; c.rpm = 1000;
  c.fx.spin = 0; c.spinA = 0;
  locate(T, c.x, c.z, i, L); copyLoc(c);
}

const L = {};
function copyLoc(c) {
  c.idx = L.i; c.s = L.s; c.lat = L.lat; c.slope = L.slope; c.bank = L.bank; c.hd = L.hd; c.groundY = L.y; c.lim = L.lim;
}

// Memasang efek pada mobil. Mengembalikan false kalau ditahan (perisai / siluman).
export function applyFx(c, type, dur) {
  const bad = type === 'slow' || type === 'spin' || type === 'invert' || type === 'blind' || type === 'tilang';
  if (bad) {
    dur *= c.P.tough;
    if (type === 'spin') {
      if (c.fx.ram > 0) { type = 'slow'; dur = 0.5; } else { c.spinMax = dur; c.drift = 0; }
    }
  }
  c.fx[type] = Math.max(c.fx[type], dur);
  return true;
}

export function stepCar(c, inp, dt, T, opt = {}) {
  const P = c.P, fx = c.fx;
  for (const k in fx) if (fx[k] > 0) fx[k] = Math.max(0, fx[k] - dt);
  c.wall = Math.max(0, c.wall - dt * 40);
  c.landed = 0; c.shifted = 0; c.driftEnd = 0;

  let st = clamp(inp.steer || 0, -1, 1);
  if (fx.invert > 0) st = -st;
  let thr = clamp(inp.throttle || 0, 0, 1), brk = clamp(inp.brake || 0, 0, 1);
  const spinning = fx.spin > 0;
  if (spinning) { thr = 0; brk = 0; st *= 0.25; }
  c.throttle = thr; c.brake = brk;
  const grow = Math.abs(st) > Math.abs(c.steer) && st * c.steer >= 0;
  c.steer = approach(c.steer, st, (grow ? P.steerRate * (inp.analog ? 2.2 : 1) : P.steerRate * 1.9) * dt);

  const fwx0 = Math.sin(c.yaw), fwz0 = Math.cos(c.yaw);
  let vf = c.vx * fwx0 + c.vz * fwz0;
  const sp0 = Math.hypot(c.vx, c.vz);
  const surf = T.grip * (fx.grip > 0 ? 1.3 : 1) * (fx.slow > 0 ? 0.92 : 1);

  // --- tenaga ---
  const wantN = !!inp.nitro && c.nitro > 0 && thr > 0 && !spinning && fx.slow <= 0 && fx.tilang <= 0;
  if (wantN && (c.nitroOn || c.nitro > 6)) { c.nitroOn = true; c.nitro = Math.max(0, c.nitro - P.nitroUse * dt); } else c.nitroOn = false;
  let top = P.vTop * (opt.pace || 1) * (1 + 0.045 * c.draft), acc = P.acc * (1 + 0.14 * c.draft);
  if (c.nitroOn) { top *= 1 + P.nitroPow; acc *= 1.75; }
  if (fx.boost > 0) { top *= 1.27; acc *= 2.3; }
  if (fx.pad > 0) { top *= 1.18; acc *= 2.2; }
  if (fx.kick > 0) { top *= 1.05; acc *= 1.5; }
  if (fx.ram > 0) { top *= 1.1; acc *= 1.35; }
  if (fx.ghost > 0) { top *= 1.08; acc *= 1.2; }
  if (fx.grip > 0) { top *= 1.04; acc *= 1.12; }
  if (fx.tow > 0) { top *= 1.2; acc *= 1.9; }
  if (fx.slow > 0) { top *= 0.5; acc *= 0.35; }
  if (fx.tilang > 0) { top = Math.min(top, 34); }

  let a = 0;
  if (thr > 0 && vf > -1) {
    const r = Math.max(0, vf) / top;
    a = r < 1 ? acc * thr * (1 - r * r * r * 0.72 - r * 0.28) : -Math.min(16, (vf - top) * 1.1 + 0.6);
    if (c.shiftT > 0) a *= 0.4;
  } else if (thr > 0) a = 14 * thr;
  if (thr < 0.05 && Math.abs(vf) > 0.05) a -= Math.sign(vf) * (1.7 + 3.4 * (vf / P.vTop) ** 2);
  if (brk > 0) a -= vf > 0.6 ? P.brake * brk * surf : vf > -13 ? 7 * brk : 0;
  if (spinning) a -= Math.sign(vf) * 13;
  const nitroCut = vf > top ? 0 : 1;

  // --- masuk / keluar drift ---
  const hb = !!inp.handbrake && !spinning;
  if (!c.drift && hb && c.onGround && Math.abs(st) > 0.3 && vf > 13) {
    c.drift = Math.sign(st);
    const phi = Math.atan2(c.vx, c.vz);
    c.beta = clamp(c.drift * wrapPi(phi - c.yaw), -0.6, 0.6);
    c.driftT = 0; c.exitT = 0; c.driftPts = 0;
  } else if (!c.drift && hb && vf > 1) a -= 9;

  let yaw = c.yaw;
  const aLat = P.grip * surf * (1 + 0.22 * (Math.min(sp0, 80) / 70) ** 2) * (brk > 0 && !c.drift ? 0.86 : 1);

  if (!c.onGround) {
    // Di udara: hanya sedikit kendali arah.
    c.yawRate = damp(c.yawRate, -c.steer * 0.35, 2, dt);
    yaw += c.yawRate * dt;
    c.aLat = damp(c.aLat, 0, 6, dt); c.aLong = damp(c.aLong, 0, 6, dt);
  } else if (c.drift) {
    // Drift berbasis sudut: arah laju dibelokkan ban, moncong menghadap lebih dalam sebesar beta.
    const d = c.drift, sd = clamp(c.steer * d, -1, 1);
    const tb = 0.34 + 0.27 * Math.max(sd, -0.5) + (hb ? 0.1 : 0);
    c.beta = damp(c.beta, tb, 4.6, dt);
    let phi = Math.atan2(c.vx, c.vz), sp = sp0;
    const turn = Math.min(1.75, (aLat * P.driftTurn * clamp(0.5 + 0.56 * sd, 0, 1.06)) / Math.max(9, sp));
    phi -= d * turn * dt;
    const sb = Math.sin(Math.max(0, c.beta));
    sp += (a * (0.9 - 0.25 * sb) - P.driftHold * (1.2 + 6.4 * sb)) * dt;
    sp = Math.max(0, sp);
    const ny = phi - d * c.beta;
    c.yawRate = wrapPi(ny - yaw) / dt;
    yaw = ny;
    c.vx = Math.sin(phi) * sp; c.vz = Math.cos(phi) * sp;
    c.driftT += dt;
    const gain = clamp(c.beta / 0.55, 0, 1.2) * clamp(sp / 38, 0.2, 1.4) * P.driftGain * P.nitroGain * (fx.grip > 0 ? 3 : 1);
    if (!c.nitroOn) c.nitro = Math.min(100, c.nitro + gain * 15 * dt);
    c.driftPts += gain * 220 * dt;
    c.aLat = damp(c.aLat, d * turn * sp, 6, dt); c.aLong = damp(c.aLong, a, 6, dt);
    if (!hb && (Math.abs(st) < 0.18 || st * d < -0.45)) c.exitT += dt; else c.exitT = 0;
    const flick = hb && st * d < -0.5;
    if (sp < 9 || c.exitT > 0.16 || flick || inp.endDrift) {
      if (c.driftT > 0.75) { fx.kick = Math.max(fx.kick, Math.min(1.3, 0.3 + c.driftT * 0.28)); c.driftEnd = c.driftPts; }
      c.drift = 0;
    }
  } else {
    // Mode cengkeram.
    const v = Math.max(0.01, Math.abs(vf));
    const yawMax = Math.min(v / P.turnR, (aLat * 1.0) / Math.max(v, 4));
    const cur = Math.sign(c.steer) * Math.abs(c.steer) ** 1.25;
    let want = -cur * yawMax * Math.sign(vf || 1);
    // Setelah drift, moncong kembali searah laju.
    const slip = sp0 > 6 && vf > 0 ? wrapPi(Math.atan2(c.vx, c.vz) - yaw) : 0;
    if (Math.abs(slip) > 0.04) want += clamp(slip * 3.2, -1.6, 1.6);
    c.yawRate = damp(c.yawRate, spinning ? 0 : want, P.resp, dt);
    yaw += c.yawRate * dt;
    const fx1 = Math.sin(yaw), fz1 = Math.cos(yaw), rx1 = -fz1, rz1 = fx1;
    let vF = c.vx * fx1 + c.vz * fz1, vR = c.vx * rx1 + c.vz * rz1;
    const grab = Math.min(Math.abs(vR), aLat * (spinning ? 0.25 : 1.25) * dt);
    const e0 = Math.hypot(vF, vR);
    vR -= Math.sign(vR) * grab;
    if (!spinning && Math.abs(vF) > 1) vF = Math.sign(vF) * Math.sqrt(Math.max(0, lerp(vF * vF, e0 * e0 - vR * vR, 0.93)));
    const load = Math.abs(c.yawRate * vF) / aLat;
    vF += a * dt - Math.sign(vF) * load * load * 2.1 * dt;
    if (thr === 0 && brk === 0 && Math.abs(vF) < 0.25) vF = 0;
    c.vx = fx1 * vF + rx1 * vR; c.vz = fz1 * vF + rz1 * vR;
    c.aLat = damp(c.aLat, -c.yawRate * vF, 7, dt); c.aLong = damp(c.aLong, a, 7, dt);
  }
  c.yaw = wrapPi(yaw);

  // Rotasi visual saat melintir (tidak memengaruhi arah fisik).
  if (spinning) c.spinA = (1 - fx.spin / Math.max(0.01, c.spinMax)) ** 0.7 * Math.PI * 4;
  else c.spinA = 0;

  // --- gerak & permukaan ---
  c.x += c.vx * dt; c.z += c.vz * dt;
  locate(T, c.x, c.z, c.idx, L);

  // Dinding pembatas.
  const lim = L.lim;
  if (Math.abs(L.lat) > lim) {
    const sd = Math.sign(L.lat), nx = L.rx * sd, nz = L.rz * sd, over = Math.abs(L.lat) - lim;
    c.x -= nx * over; c.z -= nz * over;
    const vn = c.vx * nx + c.vz * nz;
    if (vn > 0) {
      const tx = -nz, tz = nx;
      let vt = c.vx * tx + c.vz * tz;
      vt *= 1 - clamp(vn * 0.0125, 0, 0.34);
      vt -= Math.sign(vt) * Math.min(Math.abs(vt), 5 * dt);
      const back = vn > 5 ? vn * 0.22 : 0;
      c.vx = tx * vt - nx * back; c.vz = tz * vt - nz * back;
      if (vn > c.wall) { c.wall = vn; c.wallSide = sd; }
      const fwd = Math.cos(wrapPi(c.yaw - L.hd)) >= 0 ? L.hd : L.hd + Math.PI;
      c.yaw = wrapPi(c.yaw + wrapPi(fwd - c.yaw) * clamp(0.05 + vn * 0.03, 0, 0.55));
      if (c.drift && vn > 7) c.drift = 0;
    }
    locate(T, c.x, c.z, L.i, L);
  }
  copyLoc(c);

  // Tinggi: menempel ke jalan, atau melayang kalau jalan turun lebih cepat daripada gravitasi.
  const gy = L.y;
  if (c.onGround) {
    const by = c.y + c.vy * dt - GRAV * dt * dt * 0.5;
    if (by > gy + 0.07 && sp0 > 12) { c.onGround = false; c.vy -= GRAV * dt; c.y = by; c.air = 0; }
    else { c.vy = clamp((gy - c.y) / dt, -30, 30); c.y = gy; }
  } else {
    c.vy -= GRAV * dt; c.y += c.vy * dt; c.air += dt;
    if (c.y <= gy) {
      const vg = L.slope * (c.vx * T.tx[L.i] + c.vz * T.tz[L.i]);
      c.landed = Math.max(0.01, vg - c.vy); c.y = gy; c.vy = vg; c.onGround = true;
      if (c.air > 0.45) c.nitro = Math.min(100, c.nitro + 10 * P.nitroGain);
    }
  }

  c.speed = Math.hypot(c.vx, c.vz);
  c.vf = c.vx * Math.sin(c.yaw) + c.vz * Math.cos(c.yaw);
  if (!c.nitroOn && c.nitro < 100) c.nitro = Math.min(100, c.nitro + (1.1 + 5 * c.draft) * P.nitroGain * dt);

  // --- girboks (untuk suara, HUD, dan jeda oper gigi) ---
  c.shiftT = Math.max(0, c.shiftT - dt);
  const g = P.gears, vmaxG = (k) => P.vTop * 1.04 * (0.2 + 0.8 * ((k) / g) ** 1.12);
  const idle = 950, spd = Math.abs(c.vf);
  if (c.shiftT <= 0) {
    if (c.gear < g && spd > vmaxG(c.gear) * 0.965 && c.onGround) { c.gear++; c.shiftT = 0.16; c.shifted = 1; }
    else if (c.gear > 1 && spd < vmaxG(c.gear - 1) * 0.76) { c.gear--; c.shiftT = 0.1; c.shifted = -1; }
  }
  let rp = idle + (P.red - idle) * clamp(spd / vmaxG(c.gear), 0, 1.03);
  if (!c.onGround || (c.drift && thr > 0)) rp = Math.min(P.red, rp + (P.red - idle) * 0.12);
  if (spd < 6 && thr > 0 && opt.held) rp = lerp(idle, P.red * 0.82, thr);
  c.rpm = damp(c.rpm, rp, c.shiftT > 0 ? 16 : 22, dt);
  c.vTopNow = top; c.cut = nitroCut;
  return c;
}

// Tabrakan antar mobil: dua lingkaran per mobil. Mengubah kecepatan `a`; `b` ikut berubah kalau bothMove.
const OFF = [1.25, -1.25], RAD = 1.02;
export function collideCars(a, b, bothMove) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (dx * dx + dz * dz > 30 || Math.abs(a.y - b.y) > 1.6) return 0;
  if (a.fx.ghost > 0 || b.fx.ghost > 0) return 0;
  let hit = 0;
  const as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw);
  for (const oa of OFF) for (const ob of OFF) {
    const px = b.x + bs * ob - a.x - as * oa, pz = b.z + bc * ob - a.z - ac * oa;
    const d2 = px * px + pz * pz, R = RAD * 2;
    if (d2 >= R * R || d2 < 1e-6) continue;
    const d = Math.sqrt(d2), nx = px / d, nz = pz / d, pen = R - d;
    const ma = a.P.mass * (a.fx.ram > 0 ? 6 : 1), mb = b.P.mass * (b.fx.ram > 0 ? 6 : 1);
    const wa = mb / (ma + mb), wb = 1 - wa;
    const sh = bothMove ? 1 : 0.55;
    a.x -= nx * pen * wa * sh; a.z -= nz * pen * wa * sh;
    if (bothMove) { b.x += nx * pen * wb; b.z += nz * pen * wb; }
    const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
    if (rv > 0) {
      const e = 0.35 + (a.fx.ram > 0 || b.fx.ram > 0 ? 0.9 : 0), j = (1 + e) * rv * 0.5;
      a.vx -= nx * j * wa * 2 * 0.8; a.vz -= nz * j * wa * 2 * 0.8;
      if (bothMove) { b.vx += nx * j * wb * 2 * 0.8; b.vz += nz * j * wb * 2 * 0.8; }
      hit = Math.max(hit, rv);
    }
  }
  return hit;
}

// Efek slipstream 0..1: berada tepat di belakang mobil lain mengurangi hambatan angin.
export function draftOf(c, cars, len) {
  if (c.speed < 28) return 0;
  let best = 0;
  for (const o of cars) {
    if (o === c || o.speed < 22) continue;
    let ds = o.s - c.s;
    if (ds < -len / 2) ds += len; else if (ds > len / 2) ds -= len;
    if (ds < 3.5 || ds > 26) continue;
    const dl = Math.abs(o.lat - c.lat);
    if (dl > 1.9) continue;
    best = Math.max(best, (1 - (ds - 3.5) / 22.5) * (1 - dl / 2.4));
  }
  return best;
}
