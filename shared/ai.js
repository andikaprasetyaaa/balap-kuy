// Pengemudi bot. Menghasilkan input yang sama seperti pemain, lalu dijalankan lewat stepCar.
import { clamp, damp, lerp, mod, wrapPi } from './mathx.js';
import { pointAt, speedProfile } from './track.js';
import { makeCar, tuneCar } from './physics.js';

export const DIFFS = {
  __proto__: null,
  santai: { name: 'Santai', pace: 0.79, corner: 0.4, err: 0.9, band: 0.09, skill: 0.35 },
  jalanan: { name: 'Jalanan', pace: 0.89, corner: 0.52, err: 0.5, band: 0.07, skill: 0.65 },
  brutal: { name: 'Brutal', pace: 0.975, corner: 0.68, err: 0.2, band: 0.04, skill: 1 },
};

export function makeBot(racer, T, diff, rand) {
  const D = DIFFS[diff] || DIFFS.jalanan;
  const P = tuneCar(racer.car, racer.crew);
  const c = makeCar(P);
  const talent = 1 + (rand() - 0.5) * 0.05 - racer.rid * 0.002;
  return {
    c, D, rand, talent,
    prof: speedProfile(T, P.grip * T.grip * D.corner * talent, P.brake * 0.72, P.vTop * 1.35),
    bias: 0, biasT: 0, wob: rand() * 10, stuck: 0, think: rand(), wantN: false, driftHold: 0,
    inp: { steer: 0, throttle: 0, brake: 0, handbrake: false, nitro: false, analog: true },
  };
}

const p = {};
export function driveBot(b, cars, dt, T, gap) {
  const c = b.c, D = b.D, inp = b.inp;
  b.wob += dt;
  const v = Math.max(0, c.vf);
  // Mengejar / menunggu pemain manusia terdepan supaya balapan tetap rapat.
  const band = clamp(gap / 220, -1, 1) * D.band;
  const pace = D.pace * b.talent * (1 + band);

  // Menghindari mobil di depan.
  let want = 0, blocked = 0;
  for (const o of cars) {
    if (o === c || o.fx.ghost > 0) continue;
    let ds = o.s - c.s;
    if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len;
    if (ds < 1 || ds > 10 + v * 0.55) continue;
    const dl = o.lat - c.lat;
    if (Math.abs(dl) < 2.7 && o.speed < v + 2) {
      const room = o.lat > 0 ? -1 : 1;
      want = o.lat + room * 3.4 - T.line[c.idx];
      blocked = 1 - ds / (10 + v * 0.55);
    }
  }
  if (blocked) b.biasT = 1.1; else b.biasT -= dt;
  b.bias = damp(b.bias, b.biasT > 0 ? (blocked ? want : b.bias) : Math.sin(b.wob * 0.31 + c.P.mass * 9) * 1.1 * D.err, blocked ? 3 : 1.1, dt);

  const look = 4.5 + v * 0.34;
  const li = mod(c.idx + Math.round(look / T.ds), T.n);
  const L = T.lim[li] - 0.5;
  pointAt(T, c.s + look, clamp(T.line[li] + b.bias, -L, L), p);
  const e = wrapPi(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw);
  // Pure pursuit: ubah target menjadi lengkung, lalu bandingkan dengan lengkung maksimum mobil.
  const kWant = (2 * Math.sin(e)) / look;
  const kMax = Math.min(1 / c.P.turnR, (c.P.grip * T.grip) / Math.max(16, v * v));
  const cross = c.lat - clamp(T.line[c.idx] + b.bias, -T.lim[c.idx] + 0.4, T.lim[c.idx] - 0.4);
  const rel = clamp(-kWant / kMax, -1.4, 1.4) - clamp(cross * 0.035, -0.25, 0.25);
  let steer = clamp(Math.sign(rel) * Math.abs(rel) ** 0.8, -1, 1);
  if (c.fx.invert > 0) steer *= b.rand() < 0.4 ? -1 : 0.3; // bot juga bingung saat setir terbalik
  if (c.fx.blind > 0) steer += Math.sin(b.wob * 5) * 0.25;
  inp.steer = steer;

  const vi = mod(c.idx + Math.round((v * 0.14) / T.ds), T.n);
  const vt = b.prof[vi] * (0.985 + 0.015 * Math.sin(b.wob * 0.7));
  const over = v - vt;
  inp.throttle = over < 0.5 ? 1 : over < 3 ? 0.3 : 0;
  inp.brake = over > 2.5 ? clamp((over - 2.5) / 7, 0.15, 1) : 0;

  // Drift di tikungan tajam, supaya aksinya kelihatan dan nitro terisi.
  const k = T.lineK[mod(c.idx + 4, T.n)];
  if (!c.drift && Math.abs(k) > 1 / 48 && v > 17 && v < 38 && c.onGround && D.skill > 0.5 && b.driftHold <= -2.5 && c.P.driftGain > 0.85 && Math.abs(cross) < 2) b.driftHold = 0.3;
  b.driftHold -= dt;
  inp.handbrake = b.driftHold > 0 && Math.abs(steer) > 0.35 && Math.sign(-k) === Math.sign(steer);
  inp.endDrift = c.drift && (c.driftT > 1.5 || Math.abs(k) < 1 / 85 || c.lat * c.drift < -T.lim[c.idx] + 2.2);

  // Nitro di jalan lurus.
  const ahead = b.prof[mod(c.idx + Math.round((v * 1.6) / T.ds), T.n)];
  if (!b.wantN && c.nitro > 45 + 25 * (1 - D.skill) && ahead > v + 9 && Math.abs(c.steer) < 0.35) b.wantN = true;
  if (b.wantN && (c.nitro < 4 || ahead < v + 1)) b.wantN = false;
  inp.nitro = b.wantN;
  b.stuck = v < 3 && inp.throttle > 0 ? b.stuck + dt : 0;
  return pace;
}
