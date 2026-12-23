// Format biner kecil untuk posisi mobil (dikirim 30x per detik).
export const F = {
  DRIFT: 1, NITRO: 2, BRAKE: 4, AIR: 8, BOOST: 16, SHIELD: 32, GHOST: 64, RAM: 128,
  GRIP: 256, SLOW: 512, SPIN: 1024, INVERT: 2048, TILANG: 4096, TOW: 8192, DONE: 16384, BLIND: 32768,
};
export const MSG_SNAP = 1, MSG_STATE = 2;
const PI = Math.PI;
const i16 = (v) => Math.max(-32767, Math.min(32767, Math.round(v)));
const i8 = (v) => Math.max(-127, Math.min(127, Math.round(v)));

export function flagsOf(c) {
  const f = c.fx;
  return (c.drift ? F.DRIFT : 0) | (c.nitroOn ? F.NITRO : 0) | (c.brake > 0.1 ? F.BRAKE : 0) | (c.onGround ? 0 : F.AIR)
    | (f.boost > 0 || f.pad > 0 ? F.BOOST : 0) | (f.shield > 0 ? F.SHIELD : 0) | (f.ghost > 0 ? F.GHOST : 0) | (f.ram > 0 ? F.RAM : 0)
    | (f.grip > 0 ? F.GRIP : 0) | (f.slow > 0 ? F.SLOW : 0) | (f.spin > 0 ? F.SPIN : 0) | (f.invert > 0 ? F.INVERT : 0)
    | (f.tilang > 0 ? F.TILANG : 0) | (f.tow > 0 ? F.TOW : 0) | (f.blind > 0 ? F.BLIND : 0);
}

function putCar(v, o, c) {
  v.setFloat32(o, c.x); v.setFloat32(o + 4, c.y); v.setFloat32(o + 8, c.z);
  v.setInt16(o + 12, i16((c.yaw / PI) * 32767));
  v.setInt16(o + 14, i16(c.vx * 100)); v.setInt16(o + 16, i16(c.vy * 100)); v.setInt16(o + 18, i16(c.vz * 100));
  v.setInt16(o + 20, i16(c.yawRate * 1000));
  v.setInt8(o + 22, i8(c.steer * 127)); v.setInt8(o + 23, i8((c.drift || 0) * (c.beta || 0) * 100));
  v.setUint16(o + 24, Math.max(0, Math.min(65535, Math.round(c.rpm))));
  v.setUint8(o + 26, c.gear); v.setUint8(o + 27, Math.round(Math.max(0, Math.min(100, c.nitro))));
}
function getCar(v, o, c) {
  c.x = v.getFloat32(o); c.y = v.getFloat32(o + 4); c.z = v.getFloat32(o + 8);
  c.yaw = (v.getInt16(o + 12) / 32767) * PI;
  c.vx = v.getInt16(o + 14) / 100; c.vy = v.getInt16(o + 16) / 100; c.vz = v.getInt16(o + 18) / 100;
  c.yawRate = v.getInt16(o + 20) / 1000;
  c.steer = v.getInt8(o + 22) / 127; c.slip = v.getInt8(o + 23) / 100;
  c.rpm = v.getUint16(o + 24); c.gear = v.getUint8(o + 26); c.nitro = v.getUint8(o + 27);
  return c;
}
const CAR = 28;

export const STATE_SIZE = 1 + 8 + 2 + CAR;
export function packState(c, time) {
  const b = new ArrayBuffer(STATE_SIZE), v = new DataView(b);
  v.setUint8(0, MSG_STATE); v.setFloat64(1, time); v.setUint16(9, flagsOf(c)); putCar(v, 11, c);
  return b;
}
export function readState(v, out) {
  out.time = v.getFloat64(1); out.flags = v.getUint16(9);
  return getCar(v, 11, out);
}

const REC = 1 + 1 + 1 + 2 + 2 + 4 + CAR, HEAD = 1 + 8 + 1 + 1, PRJ = 1 + 1 + 4 + 4;
export function packSnap(time, racers, shots) {
  const b = new ArrayBuffer(HEAD + racers.length * REC + shots.length * PRJ), v = new DataView(b);
  v.setUint8(0, MSG_SNAP); v.setFloat64(1, time); v.setUint8(9, racers.length); v.setUint8(10, shots.length);
  let o = HEAD;
  for (const r of racers) {
    v.setUint8(o, r.rid); v.setUint8(o + 1, Math.max(0, Math.min(255, r.lap))); v.setUint8(o + 2, r.rank);
    v.setUint16(o + 3, (r.bot ? flagsOf(r.car) : r.flags | flagsOf(r.car)) | (r.fin !== null ? F.DONE : 0));
    v.setUint16(o + 5, Math.max(0, Math.min(65535, Math.round(time - r.sampleT))));
    v.setFloat32(o + 7, r.prog); putCar(v, o + 11, r.car);
    o += REC;
  }
  for (const p of shots) {
    v.setUint8(o, p.id & 255); v.setUint8(o + 1, p.to); v.setFloat32(o + 2, p.s); v.setFloat32(o + 6, p.lat);
    o += PRJ;
  }
  return b;
}
export function readSnap(v, each, shot) {
  const time = v.getFloat64(1), n = v.getUint8(9), m = v.getUint8(10);
  let o = HEAD;
  for (let i = 0; i < n; i++, o += REC) {
    const rid = v.getUint8(o);
    const r = { rid, lap: v.getUint8(o + 1), rank: v.getUint8(o + 2), flags: v.getUint16(o + 3), age: v.getUint16(o + 5), prog: v.getFloat32(o + 7) };
    getCar(v, o + 11, r);
    each(r, time);
  }
  for (let i = 0; i < m; i++, o += PRJ) shot({ id: v.getUint8(o), to: v.getUint8(o + 1), s: v.getFloat32(o + 2), lat: v.getFloat32(o + 6) }, time);
  return time;
}
