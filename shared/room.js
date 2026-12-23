// Satu ruang balap: lobi, hitung mundur, balapan, item, dan hasil.
// Kelas ini tidak tahu soal jaringan. Server memakainya lewat WebSocket, mode solo memakainya langsung di browser.
import { clamp, mod, rng } from './mathx.js';
import { ARENA, ARENAS } from './arenas.js';
import { buildTrack, locate, pointAt } from './track.js';
import { applyFx, collideCars, draftOf, makeCar, placeCar, stepCar, tuneCar } from './physics.js';
import { DIFFS, driveBot, makeBot } from './ai.js';
import { CAR, CARS, LIVERIES, NEONS } from './cars.js';
import { CREW, CREWMATE } from './crew.js';
import { SKILLS, rollItem } from './skills.js';
import { F, packSnap, readState } from './proto.js';

export const MAX_PLAYERS = 10;
export const MAX_LAPS = 20;
const TICK = 1 / 60;
const POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
const BOT_NAMES = ['Ujang Turbo', 'Codet', 'Mang Asep', 'Si Botak', 'Kuproy', 'Gembul', 'Paijo', 'Bang Jali', 'Cak Nitro', 'Juki', 'Bagong', 'Sableng', 'Kalong', 'Udin Petot'];

const tracks = new Map();
export function getTrack(id) {
  if (!tracks.has(id)) tracks.set(id, buildTrack(ARENA[id]));
  return tracks.get(id);
}

// Isi pesan dari jaringan tidak bisa dipercaya: tipenya dicek dulu sebelum dipakai.
const HEX = /^#[0-9a-f]{6}$/i;
const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const obj = (o) => (o && typeof o === 'object' ? o : {});
const num = (v, lo, hi, base) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : base);
export function cleanName(s, max = 14) {
  return (typeof s === 'string' ? s.slice(0, 200) : '').replace(/[^\p{L}\p{N} _.\-!?]/gu, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
export function cleanProfile(p) {
  p = obj(p);
  const car = own(CAR, p.car) ? p.car : 'r34';
  return {
    name: cleanName(p.name) || 'Tanpa Nama',
    crew: own(CREWMATE, p.crew) ? p.crew : 'raka',
    car,
    color: typeof p.color === 'string' && HEX.test(p.color) ? p.color : CAR[car].colors[0],
    neon: NEONS.includes(p.neon) ? p.neon : NEONS[0],
    livery: LIVERIES.some((l) => l.id === p.livery) ? p.livery : 'polos',
    plate: cleanName(p.plate, 10).toUpperCase() || 'B 2099 LR',
  };
}
export function cleanSettings(s, base = {}) {
  s = obj(s);
  const o = { arena: 'jakarta', laps: 3, bots: 5, diff: 'jalanan', skills: true, ...base };
  if (own(ARENA, s.arena)) o.arena = s.arena;
  o.laps = num(s.laps, 1, MAX_LAPS, o.laps);
  o.bots = num(s.bots, 0, 9, o.bots);
  if (own(DIFFS, s.diff)) o.diff = s.diff;
  if (typeof s.skills === 'boolean') o.skills = s.skills;
  return o;
}

export class Room {
  constructor({ code = 'SOLO', name = 'Markas', send, solo = false, seed = 1, now = () => performance.now() }) {
    Object.assign(this, { code, name, solo, sendTo: send, now });
    this.rand = rng(seed);
    this.players = new Map();
    this.host = null;
    this.phase = 'lobby';
    this.settings = cleanSettings();
    this.racers = [];
    this.last = this.now();
    this.acc = 0;
    this.raceNo = 0;
  }

  // ---------- lobi ----------
  add(pid, profile) {
    if (this.players.size >= MAX_PLAYERS) return false;
    this.players.set(pid, { pid, ...cleanProfile(profile), ready: false, online: true, loaded: false, pts: 0, wins: 0 });
    if (this.host === null) this.host = pid;
    this.lobby();
    return true;
  }

  remove(pid) {
    if (!this.players.delete(pid)) return;
    if (this.host === pid) this.host = [...this.players.values()].find((p) => p.online)?.pid ?? this.players.keys().next().value ?? null;
    const r = this.racers.find((q) => q.pid === pid);
    if (r && this.phase !== 'lobby') { r.pid = null; this.toBot(r); }
    this.lobby();
  }

  // Koneksi terputus sementara: pemain masih terdaftar, mobilnya dikemudikan bot sampai dia kembali.
  setOnline(pid, on) {
    const p = this.players.get(pid);
    if (!p) return;
    p.online = on; if (!on) p.offAt = this.now();
    const r = this.racers.find((q) => q.pid === pid);
    if (!on) {
      if (this.host === pid) this.host = [...this.players.values()].find((q) => q.online)?.pid ?? pid;
      if (r && this.phase !== 'lobby') this.toBot(r);
      p.loaded = true;
    }
    this.lobby();
  }

  // Pemain kembali di tengah balapan: kirim ulang data balapan dan serahkan lagi kemudinya.
  resume(pid) {
    const p = this.players.get(pid);
    if (!p) return;
    this.setOnline(pid, true);
    const r = this.racers.find((q) => q.pid === pid);
    if (r && (this.phase === 'race' || this.phase === 'count' || this.phase === 'load')) {
      p.loaded = false; r.waiting = true;
      this.send(pid, { ...this.loadMsg, you: r.rid, resume: this.phase !== 'load' });
    }
  }

  send(pid, m) { const p = this.players.get(pid); if (p && p.online) this.sendTo(pid, m); }
  cast(m) { for (const p of this.players.values()) if (p.online) this.sendTo(p.pid, m); }

  lobbyState() {
    return {
      t: 'lobby', code: this.code, name: this.name, host: this.host, phase: this.phase, settings: this.settings,
      players: [...this.players.values()].map(({ pid, name, crew, car, color, neon, livery, plate, ready, online, pts, wins }) =>
        ({ pid, name, crew, car, color, neon, livery, plate, ready, online, pts, wins })),
    };
  }
  lobby() { this.cast(this.lobbyState()); }

  handle(pid, m) {
    const p = this.players.get(pid);
    if (!p) return;
    const isHost = pid === this.host;
    switch (m.t) {
      case 'profile': if (this.phase === 'lobby') { Object.assign(p, cleanProfile({ ...p, ...obj(m.p) })); this.lobby(); } break;
      case 'ready': if (this.phase === 'lobby') { p.ready = !!m.on; this.lobby(); } break;
      case 'settings': if (isHost && this.phase === 'lobby') { this.settings = cleanSettings(m.s, this.settings); this.lobby(); } break;
      case 'start': if (isHost && this.phase === 'lobby') this.start(); break;
      case 'loaded': this.loaded(p); break;
      case 'use': this.use(this.racers.find((r) => r.pid === pid), m.slot); break;
      case 'emote': {
        const { id } = m, t = this.now();
        if (!Number.isInteger(id) || id < 0 || id > 11 || t < (p.emoteAt || 0)) break;
        p.emoteAt = t + 700;
        this.cast({ t: 'emote', pid, rid: this.racers.find((r) => r.pid === pid)?.rid ?? -1, id });
        break;
      }
      case 'kick': if (isHost && m.pid !== pid && this.players.has(m.pid)) { this.send(m.pid, { t: 'kicked' }); this.onKick?.(m.pid); this.remove(m.pid); } break;
      case 'abort': if (isHost && this.phase !== 'lobby') this.finish(true); break;
    }
  }

  // ---------- memulai balapan ----------
  start() {
    const T = (this.T = getTrack(this.settings.arena));
    const S = this.settings, humans = [...this.players.values()].filter((p) => p.online);
    this.raceNo++;
    const nb = clamp(S.bots, 0, MAX_PLAYERS - humans.length);
    const names = [...BOT_NAMES].sort(() => this.rand() - 0.5);
    const usedCrew = new Set(humans.map((h) => h.crew)), usedCar = new Set(humans.map((h) => h.car));
    const pickNew = (list, used) => {
      const free = list.filter((q) => !used.has(q.id)), q = this.rand.pick(free.length ? free : list);
      used.add(q.id); return q.id;
    };
    const entries = humans.map((h) => ({ pid: h.pid, bot: false, name: h.name, crew: h.crew, car: h.car, color: h.color, neon: h.neon, livery: h.livery, plate: h.plate }));
    for (let i = 0; i < nb; i++) {
      const car = pickNew(CARS, usedCar);
      entries.push({
        pid: null, bot: true, name: names[i], crew: pickNew(CREW, usedCrew), car,
        color: this.rand.pick(CAR[car].colors), neon: this.rand.pick(NEONS), livery: this.rand.pick(LIVERIES).id, plate: 'BOT ' + (10 + this.rand.int(0, 89)),
      });
    }
    // Urutan grid diacak; pemain solo mulai dari belakang supaya ada yang disalip.
    const order = entries.map((_, i) => i).sort(() => this.rand() - 0.5);
    if (humans.length === 1 && entries.length > 2) { order.splice(order.indexOf(0), 1); order.splice(Math.max(1, entries.length - 2), 0, 0); }
    this.racers = entries.map((e, rid) => {
      const g = T.grid[order.indexOf(rid)];
      const bot = e.bot ? makeBot({ ...e, rid }, T, S.diff, this.rand) : null;
      const car = bot ? bot.c : makeCar(tuneCar(e.car, e.crew));
      placeCar(car, T, g.i, g.lat);
      return {
        ...e, rid, bot, car, grid: order.indexOf(rid), flags: 0, sampleT: 0, rxT: 0, prevS: car.s, prog: -g.back, lap: 1, rank: order.indexOf(rid) + 1,
        fin: null, lapT0: 0, laps: [], best: null, item: null, rollT: 0, rollItem: null, sigAt: 0, immune: 0, useT: 0, waiting: false, hits: 0,
      };
    });
    this.boxes = T.boxes.map(() => 0);
    this.oils = []; this.shots = []; this.nextId = 1; this.firstFin = 0; this.goAt = 0; this.endAt = 0;
    this.phase = 'load'; this.loadAt = this.now();
    for (const p of this.players.values()) { p.loaded = !p.online; p.ready = false; }
    this.loadMsg = {
      t: 'load', arena: S.arena, laps: S.laps, skills: S.skills, no: this.raceNo,
      racers: this.racers.map(({ rid, pid, bot, name, crew, car, color, neon, livery, plate, grid }, i) =>
        ({ rid, pid, bot: !!bot, name, crew, car: entries[i].car, color, neon, livery, plate, grid })),
    };
    for (const r of this.racers) if (r.pid) this.send(r.pid, { ...this.loadMsg, you: r.rid });
    this.lobby();
  }

  loaded(p) {
    p.loaded = true;
    const r = this.racers.find((q) => q.pid === p.pid);
    if (r && r.waiting) { // kembali dari koneksi putus
      r.waiting = false;
      const c = r.car;
      this.send(p.pid, {
        t: 'sync', goAt: this.goAt, phase: this.phase, prog: r.prog, lap: r.lap, laps: r.laps, fin: r.fin, item: r.item, sigIn: Math.max(0, r.sigAt - this.raceT()),
        car: { x: c.x, y: c.y, z: c.z, yaw: c.yaw, vx: c.vx, vz: c.vz, nitro: c.nitro, idx: c.idx },
        oils: this.oils.map(({ id, x, y, z, hd }) => ({ id, x, y, z, hd })),
      });
      r.handover = true;
    }
  }

  raceT(t = this.now()) { return (t - this.goAt) / 1000; }

  toBot(r) {
    if (r.bot || !this.T) return;
    const b = makeBot({ rid: r.rid, car: this.loadMsg.racers[r.rid].car, crew: r.crew }, this.T, this.settings.diff, this.rand);
    const c = r.car;
    b.c = c; r.bot = b; r.auto = true;
    c.y = c.y || 0;
    locate(this.T, c.x, c.z, c.idx, tmp); c.idx = tmp.i;
  }

  // ---------- data posisi dari pemain ----------
  state(pid, view) {
    if (this.phase !== 'race' && this.phase !== 'count') return;
    const r = this.racers.find((q) => q.pid === pid);
    if (!r || r.waiting) return;
    const s = readState(view, {});
    for (const k of ['x', 'y', 'z', 'yaw', 'vx', 'vy', 'vz', 'time']) if (!Number.isFinite(s[k])) return;
    const t = this.now();
    if (r.auto) {
      if (!r.handover) return;
      r.bot = null; r.auto = false; r.handover = false;
    }
    if (r.bot) return;
    const c = r.car;
    if (this.phase === 'race') {
      // Tolak lompatan posisi yang tidak masuk akal.
      const d = Math.hypot(s.x - c.x, s.z - c.z), el = Math.max(0.03, (t - (r.rxT || t)) / 1000);
      if (r.rxT && d > 60 + el * 130) return;
      c.x = s.x; c.y = s.y; c.z = s.z; c.vx = s.vx; c.vy = s.vy; c.vz = s.vz;
    }
    c.yaw = s.yaw; c.yawRate = s.yawRate; c.steer = s.steer; c.rpm = s.rpm; c.gear = s.gear; c.nitro = s.nitro;
    c.drift = Math.sign(s.slip); c.beta = Math.abs(s.slip); c.onGround = !(s.flags & F.AIR);
    c.speed = Math.hypot(c.vx, c.vz);
    // Efek kosmetik dari klien; efek yang menentukan (perisai, hantu, dll) dihitung server.
    r.flags = s.flags & (F.DRIFT | F.NITRO | F.BRAKE | F.AIR | F.BOOST);
    c.nitroOn = !!(s.flags & F.NITRO); c.brake = s.flags & F.BRAKE ? 1 : 0;
    r.sampleT = clamp(s.time, t - 400, t); r.rxT = t;
    if (this.phase === 'race') this.advance(r, this.raceT(r.sampleT));
  }

  advance(r, time) {
    const T = this.T, c = r.car;
    locate(T, c.x, c.z, c.idx, tmp);
    c.idx = tmp.i; c.s = tmp.s; c.lat = tmp.lat;
    let ds = c.s - r.prevS;
    if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len;
    r.prevS = c.s; r.prog += ds;
    if (r.fin !== null) return;
    const done = Math.floor(r.prog / T.len);
    if (done >= r.lap && r.prog > 0) {
      const cross = time - (r.prog - done * T.len) / Math.max(5, c.speed);
      const lt = cross - r.lapT0;
      r.lapT0 = cross; r.laps.push(lt); r.best = r.best === null ? lt : Math.min(r.best, lt);
      r.lap = done + 1;
      if (r.laps.length >= this.settings.laps) {
        r.fin = cross; r.item = null; r.lap = this.settings.laps;
        this.rankAll();
        this.cast({ t: 'ev', e: 'fin', r: r.rid, time: r.fin, pos: r.rank });
        if (!r.bot && !this.firstFin) this.firstFin = this.now();
      } else this.cast({ t: 'ev', e: 'lap', r: r.rid, lap: r.lap, time: lt, best: r.best });
    }
  }

  rankAll() {
    const a = [...this.racers].sort((p, q) => (p.fin !== null || q.fin !== null ? (p.fin ?? 1e9) - (q.fin ?? 1e9) : q.prog - p.prog));
    a.forEach((r, i) => { r.rank = i + 1; });
    return a;
  }

  // ---------- putaran waktu ----------
  tick() {
    const t = this.now();
    const el = Math.min(250, t - this.last) / 1000;
    this.last = t;
    if (this.phase === 'load') {
      const all = [...this.players.values()].every((p) => p.loaded || !this.racers.some((r) => r.pid === p.pid));
      if (all || t - this.loadAt > 40000) {
        this.phase = 'count'; this.goAt = t + 5200;
        this.cast({ t: 'count', goAt: this.goAt });
      }
      return;
    }
    if (this.phase === 'count') { if (t >= this.goAt) { this.phase = 'race'; for (const r of this.racers) r.rxT = 0; } else { this.snap(t); return; } }
    if (this.phase !== 'race') return;
    this.acc = Math.min(this.acc + el, 0.25);
    while (this.acc >= TICK) { this.acc -= TICK; this.step(TICK, t - this.acc * 1000); }
    this.snap(t);
    this.checkEnd(t);
  }

  snap(t) {
    if (t - (this.snapT || 0) < 31) return;
    this.snapT = t;
    this.cast(packSnap(t, this.racers, this.shots));
  }

  step(dt, t) {
    const T = this.T, cars = this.racers.map((r) => r.car), rt = this.raceT(t);
    let lead = -1e9;
    for (const r of this.racers) if (!r.bot && r.fin === null) lead = Math.max(lead, r.prog);
    for (const r of this.racers) {
      const c = r.car;
      if (r.bot) {
        c.draft = draftOf(c, cars, T.len);
        const pace = driveBot(r.bot, cars, dt, T, lead > -1e8 ? lead - r.prog : 0);
        if (r.fin !== null) { r.bot.inp.throttle *= 0.7; r.bot.inp.nitro = false; }
        stepCar(c, r.bot.inp, dt, T, { pace });
        for (const p of T.pads) if (Math.abs(p.s - c.s) < 3.5 && Math.abs(p.lat - c.lat) < 2.3) c.fx.pad = 0.8;
        if (r.bot.stuck > 2.5) { const i = mod(c.idx + 3, T.n); placeCar(c, T, i, clamp(T.line[i], -T.lim[i], T.lim[i])); r.bot.stuck = 0; }
        if (r.towTo !== undefined) this.towStep(r);
        r.sampleT = t;
        this.advance(r, rt);
        if (this.settings.skills && r.fin === null) this.botSkill(r, dt);
      } else {
        for (const k in c.fx) if (c.fx[k] > 0) c.fx[k] = Math.max(0, c.fx[k] - dt);
        // Pemain yang tidak mengirim data (layar mati, dsb.) dibuat tembus supaya tidak menghalangi.
        if (t - Math.max(r.rxT, this.goAt) > 1500) c.fx.ghost = Math.max(c.fx.ghost, 0.2);
      }
    }
    for (let i = 0; i < this.racers.length; i++) for (let j = i + 1; j < this.racers.length; j++) {
      const a = this.racers[i], b = this.racers[j];
      if (a.bot && b.bot) collideCars(a.car, b.car, true);
      else if (a.bot) collideCars(a.car, b.car, false);
      else if (b.bot) collideCars(b.car, a.car, false);
    }
    this.rankAll();
    if (this.settings.skills) this.items(dt, t);
  }

  // ---------- item & skill ----------
  items(dt, t) {
    const T = this.T, n = this.racers.length;
    for (const r of this.racers) {
      if (r.fin !== null) continue;
      if (r.rollT > 0) {
        r.rollT -= dt;
        if (r.rollT <= 0) { r.item = r.rollItem; if (r.pid) this.send(r.pid, { t: 'item', k: r.item }); }
        continue;
      }
      if (r.item) continue;
      const c = r.car;
      for (let b = 0; b < T.boxes.length; b++) {
        const q = T.boxes[b];
        if (t < this.boxes[b] || Math.abs(q.lat - c.lat) > 2.1) continue;
        const ds = Math.abs(q.s - c.s);
        if (ds > 3.4 + c.speed * dt && ds < T.len - 5) continue;
        this.boxes[b] = t + 3200;
        r.rollItem = rollItem(this.rand, r.rank, n); r.rollT = 0.85;
        this.cast({ t: 'ev', e: 'box', b, r: r.rid });
        break;
      }
    }
    for (let k = this.oils.length - 1; k >= 0; k--) {
      const o = this.oils[k];
      let gone = t > o.until;
      for (const r of this.racers) {
        if (gone) break;
        if (r.rid === o.owner && t < o.t0 + 1500) continue;
        const c = r.car;
        if (Math.hypot(c.x - o.x, c.z - o.z) > 2.5 || Math.abs(c.y - o.y) > 1.2) continue;
        this.hit(r, 'spin', 1.05, o.owner, 'oli'); gone = true;
      }
      if (gone) { this.oils.splice(k, 1); this.cast({ t: 'ev', e: 'oil-', id: o.id }); }
    }
    for (let k = this.shots.length - 1; k >= 0; k--) {
      const p = this.shots[k], tg = this.racers[p.to], c = tg.car;
      let ds = c.s - p.s;
      if (ds < -T.len / 2) ds += T.len; else if (ds > T.len / 2) ds -= T.len;
      p.v = Math.min(118, p.v + 40 * dt);
      const v = Math.max(p.v, c.speed + 22);
      p.lat += clamp(c.lat - p.lat, -14 * dt, 14 * dt); p.ttl -= dt;
      if (ds <= v * dt + 2) {
        this.shots.splice(k, 1);
        this.cast({ t: 'ev', e: 'boom', id: p.id & 255, r: tg.rid });
        this.hit(tg, 'spin', SKILLS[p.k].dur, p.from, p.k);
      } else if (p.ttl <= 0 || tg.fin !== null) { this.shots.splice(k, 1); this.cast({ t: 'ev', e: 'boom', id: p.id & 255, r: -1 }); }
      else p.s = mod(p.s + v * dt, T.len);
    }
  }

  ahead(r) { // pembalap di depan, urut dari yang terdekat
    return this.racers.filter((o) => o !== r && o.fin === null && o.rank < r.rank).sort((a, b) => b.rank - a.rank);
  }
  gap(a, b) { // jarak b di depan a, dihitung di sepanjang lintasan
    let d = b.car.s - a.car.s;
    const L = this.T.len;
    if (d < -L / 2) d += L; else if (d > L / 2) d -= L;
    return d;
  }

  use(r, slot) {
    if (!r || this.phase !== 'race' || !this.settings.skills || r.fin !== null || r.car.fx.spin > 0) return;
    const rt = this.raceT();
    if (rt < 0) return;
    if (slot === 'sig') {
      const k = CREWMATE[r.crew].skill;
      if (rt < r.sigAt) return;
      r.sigAt = rt + SKILLS[k].cd * r.car.P.cool;
      if (r.pid) this.send(r.pid, { t: 'sig', in: r.sigAt - rt });
      this.fire(r, k);
    } else if (r.item) {
      const k = r.item;
      r.item = null;
      if (r.pid) this.send(r.pid, { t: 'item', k: null });
      this.fire(r, k);
    }
  }

  fire(r, k) {
    const S = SKILLS[k], c = r.car, T = this.T, t = this.now();
    const ev = { t: 'ev', e: 'use', r: r.rid, k };
    const self = (type, dur) => { applyFx(c, type, dur); ev.fx = type; ev.d = dur; };
    const targets = [];
    switch (k) {
      case 'gaspol': self('boost', S.dur); if (r.bot) c.nitro = Math.min(100, c.nitro + 40); break;
      case 'nitro': self('boost', S.dur); break;
      case 'perisai': self('shield', S.dur); break;
      case 'seruduk': self('ram', S.dur); break;
      case 'siluman': self('ghost', S.dur); break;
      case 'tarian': self('grip', S.dur); break;
      case 'colongan': case 'emp':
        for (const o of this.racers) if (o !== r && o.fin === null) { const d = this.gap(r, o); if (d > -S.back && d < S.range) targets.push([o, 'slow', S.dur]); }
        break;
      case 'semprot': case 'pilox':
        for (const o of this.racers) if (o !== r && o.fin === null) { const d = this.gap(r, o); if (d > 0 && d < S.range) targets.push([o, 'blind', S.dur]); }
        break;
      case 'kebalik': {
        const near = this.racers.filter((o) => o !== r && o.fin === null && this.gap(r, o) > 0 && this.gap(r, o) < S.range).sort((a, b) => this.gap(r, a) - this.gap(r, b));
        for (const o of near.slice(0, 3)) targets.push([o, 'invert', S.dur]);
        break;
      }
      case 'tilang': { const o = this.rankAll().find((q) => q.fin === null); if (o && o !== r) targets.push([o, 'tilang', S.dur]); break; }
      case 'telolet':
        for (const o of this.racers) {
          if (o === r || o.fin !== null) continue;
          const dx = o.car.x - c.x, dz = o.car.z - c.z, d = Math.hypot(dx, dz);
          if (d > S.range || Math.abs(o.car.y - c.y) > 5) continue;
          targets.push([o, 'slow', 0.35]);
          const f = 13 * (1 - (d / S.range) * 0.6), nx = dx / (d || 1), nz = dz / (d || 1);
          if (o.car.fx.ghost > 0 || o.car.fx.shield > 0) continue;
          if (o.bot) { o.car.vx += nx * f; o.car.vz += nz * f; } else this.send(o.pid, { t: 'push', x: nx * f, z: nz * f });
        }
        break;
      case 'oli': this.spill(r, -6, 0, t); break;
      case 'banjiroli': for (const [b, l] of [[-6, -3.1], [-9.5, 0], [-6, 3.1]]) this.spill(r, b, l, t); break;
      case 'drone': case 'pemburu': {
        const tg = this.ahead(r)[0] || this.racers.filter((o) => o !== r && o.fin === null).sort((a, b) => a.rank - b.rank)[0];
        if (!tg) break;
        const id = this.nextId++;
        this.shots.push({ id, k, s: c.s, lat: c.lat, v: Math.max(60, c.speed + 26), from: r.rid, to: tg.rid, ttl: 9 });
        ev.to = tg.rid; ev.id = id & 255;
        break;
      }
      case 'derek': {
        const tg = this.ahead(r).find((o) => this.gap(r, o) > 6 && this.gap(r, o) < S.range);
        if (tg) { ev.to = tg.rid; r.towTo = tg.rid; }
        self('tow', tg ? S.dur : 0.9);
        break;
      }
    }
    this.cast(ev);
    for (const [o, type, dur] of targets) this.hit(o, type, dur, r.rid, k);
  }

  towStep(r) {
    const tg = this.racers[r.towTo];
    if (!tg || r.car.fx.tow <= 0 || this.gap(r, tg) < 7) { r.car.fx.tow = 0; r.towTo = undefined; }
  }

  spill(r, back, dl, t) {
    const c = r.car, i = c.idx, L = this.T.lim[i];
    const p = pointAt(this.T, c.s + back, clamp(c.lat + dl, -L, L));
    const o = { id: this.nextId++, x: p.x, y: p.y, z: p.z, hd: p.hd, owner: r.rid, t0: t, until: t + 32000 };
    this.oils.push(o);
    if (this.oils.length > 24) { const d = this.oils.shift(); this.cast({ t: 'ev', e: 'oil-', id: d.id }); }
    this.cast({ t: 'ev', e: 'oil+', id: o.id, x: o.x, y: o.y, z: o.z, hd: o.hd });
  }

  hit(r, type, dur, src, k) {
    const c = r.car, t = this.now();
    if (r.fin !== null) return;
    if (c.fx.ghost > 0) { this.cast({ t: 'ev', e: 'miss', r: r.rid, k }); return; }
    if (c.fx.shield > 0) { c.fx.shield = 0; r.immune = t + 600; this.cast({ t: 'ev', e: 'block', r: r.rid, s: src, k }); return; }
    const hard = type === 'spin' || type === 'slow' || type === 'tilang';
    if (hard && t < r.immune) return;
    if (hard) r.immune = t + dur * 1000 + 1500;
    const s = this.racers[src];
    if (s && s !== r) s.hits++;
    // Untuk pemain, fisiknya dijalankan di perangkatnya; server hanya mencatat durasinya.
    applyFx(c, type, dur);
    this.cast({ t: 'ev', e: 'hit', r: r.rid, fx: type, d: dur, s: src, k });
  }

  botSkill(r, dt) {
    const b = r.bot, D = b.D;
    b.think -= dt;
    if (b.think > 0 || r.car.fx.spin > 0) return;
    b.think = 0.35 + this.rand() * 0.7;
    if (this.raceT() < 7 || this.rand() > D.skill * 0.7) return;
    const near = this.ahead(r)[0], d = near ? this.gap(r, near) : 999;
    const behind = this.racers.find((o) => o.rank === r.rank + 1), db = behind ? -this.gap(r, behind) : 999;
    const straight = Math.abs(this.T.lineK[mod(r.car.idx + 12, this.T.n)]) < 0.006;
    const good = {
      gaspol: straight, nitro: straight, colongan: d < 80, emp: d < 45, semprot: d < 140, pilox: d < 90, kebalik: d < 160, telolet: d < 16 || db < 12,
      banjiroli: db < 45, oli: db < 40, seruduk: d < 25, siluman: d < 30 || straight, tarian: !straight, pemburu: d < 260, drone: d < 220,
      derek: d > 14 && d < 115, perisai: r.rank < 4 || db < 40, tilang: r.rank > 2,
    };
    if (r.item && (good[r.item] || this.rand() < 0.04)) this.use(r, 'item');
    else if (this.raceT() >= r.sigAt && good[CREWMATE[r.crew].skill]) this.use(r, 'sig');
  }

  // ---------- akhir balapan ----------
  checkEnd(t) {
    const humans = this.racers.filter((r) => r.pid && this.players.has(r.pid));
    // Yang baru saja terputus masih ditunggu sebentar. Kalau semua terputus, balapan tetap jalan sampai ada yang kembali
    // atau kursinya dihapus server: Wi-Fi yang tersendat tidak boleh mengakhiri balapan.
    let active = humans.filter((r) => { const p = this.players.get(r.pid); return p.online || t - p.offAt < 10000; });
    if (!active.length) active = humans;
    const left = active.filter((r) => r.fin === null).length;
    if (!this.endAt) {
      if (left === 0) this.endAt = t + (this.solo ? 1500 : 2500);
      else if (this.firstFin && humans.length > 1) { this.endAt = t + 45000; this.cast({ t: 'ev', e: 'lastcall', in: 45 }); }
      else if (this.raceT(t) > this.settings.laps * 260) this.endAt = t;
    } else if (left === 0) this.endAt = Math.min(this.endAt, t + 2500);
    if (this.endAt && t >= this.endAt) this.finish(false);
  }

  finish(aborted) {
    if (this.phase === 'lobby') return;
    const T = this.T, rt = this.raceT(), total = this.settings.laps * T.len;
    const list = this.racers.map((r) => {
      let time = r.fin, dnf = false;
      if (time === null) {
        if (r.bot && !r.auto) time = rt + (total - r.prog) / Math.max(30, r.prog > 100 ? r.prog / Math.max(1, rt) : 45); else dnf = true;
      }
      return { rid: r.rid, pid: r.pid, name: r.name, crew: r.crew, car: this.loadMsg.racers[r.rid].car, color: r.color, bot: this.loadMsg.racers[r.rid].bot, time, dnf, prog: r.prog, best: r.best, hits: r.hits };
    }).sort((a, b) => (a.dnf !== b.dnf ? (a.dnf ? 1 : -1) : a.dnf ? b.prog - a.prog : a.time - b.time));
    list.forEach((q, i) => {
      q.pos = i + 1; q.pts = q.dnf ? 0 : POINTS[i];
      const p = q.pid && this.players.get(q.pid);
      if (p && !aborted) { p.pts += q.pts; if (i === 0) p.wins++; }
    });
    this.phase = 'lobby';
    for (const p of this.players.values()) { p.ready = false; p.loaded = false; }
    this.cast({ t: 'result', aborted: !!aborted, arena: this.settings.arena, laps: this.settings.laps, list });
    this.racers = [];
    this.lobby();
  }
}
const tmp = {};
export { ARENAS };
