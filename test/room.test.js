import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, getTrack, cleanProfile, cleanSettings, MAX_PLAYERS } from '../shared/room.js';
import { ARENAS } from '../shared/arenas.js';
import { CARS } from '../shared/cars.js';
import { CREW } from '../shared/crew.js';
import { SKILLS } from '../shared/skills.js';
import { makeBot, driveBot } from '../shared/ai.js';
import { applyFx, placeCar, stepCar } from '../shared/physics.js';
import { packState, readSnap, MSG_SNAP } from '../shared/proto.js';
import { rng } from '../shared/mathx.js';

// Dunia uji dengan jam palsu supaya balapan beberapa menit selesai dalam sekejap.
function world(opt = {}) {
  const w = { t: 1000, box: new Map(), snaps: 0, drop: new Set() };
  w.room = new Room({ solo: false, seed: 7, now: () => w.t, send: (pid, m) => w.box.get(pid)?.(m), ...opt });
  return w;
}
// Pemain tiruan: mengemudikan mobilnya sendiri dan bicara lewat pesan yang sama dengan browser.
class FakePlayer {
  constructor(w, pid, i) {
    Object.assign(this, { w, pid, log: [], evs: [], me: null, result: null, seen: new Map(), acc: 0, sendT: 0 });
    w.box.set(pid, (m) => this.on(m));
    this.ok = w.room.add(pid, { name: 'P' + i, car: CARS[i % CARS.length].id, crew: CREW[i % CREW.length].id });
    this.seed = i;
  }
  on(m) {
    if (m instanceof ArrayBuffer) {
      const v = new DataView(m);
      assert.equal(v.getUint8(0), MSG_SNAP);
      readSnap(v, (r) => this.seen.set(r.rid, r), () => {});
      this.w.snaps++;
      return;
    }
    if (m.t === 'load') {
      this.T = getTrack(m.arena); this.me = m.you;
      const r = m.racers[m.you], g = this.T.grid[r.grid];
      this.bot = makeBot({ rid: r.rid, car: r.car, crew: r.crew }, this.T, 'brutal', rng(this.seed + 3));
      placeCar(this.bot.c, this.T, g.i, g.lat);
      this.w.room.handle(this.pid, { t: 'loaded' });
    } else if (m.t === 'count') this.goAt = m.goAt;
    else if (m.t === 'ev') { this.evs.push(m); if (m.e === 'hit' && m.r === this.me) applyFx(this.bot.c, m.fx, m.d); if (m.e === 'use' && m.r === this.me && m.fx) applyFx(this.bot.c, m.fx, m.d); }
    else if (m.t === 'item') { this.item = m.k; if (m.k) this.useAt = this.w.t + 900; }
    else if (m.t === 'result') this.result = m;
    else this.log.push(m);
  }
  step(dt) {
    if (!this.goAt || this.result) return;
    if (this.w.t >= this.goAt) {
      const pace = driveBot(this.bot, [this.bot.c], dt, this.T, 0);
      stepCar(this.bot.c, this.bot.inp, dt, this.T, { pace });
      if (this.item && this.w.t > this.useAt) this.w.room.handle(this.pid, { t: 'use', slot: 'item' });
      if (Math.random() < 0.002) this.w.room.handle(this.pid, { t: 'use', slot: 'sig' });
    }
    if (this.w.t - this.sendT > 33) { this.sendT = this.w.t; this.w.room.state(this.pid, new DataView(packState(this.bot.c, this.w.t))); }
  }
}
function run(w, ps, maxSec) {
  for (let i = 0; i < maxSec * 60; i++) {
    w.t += 1000 / 60;
    for (const p of ps) p.step(1 / 60);
    w.room.tick();
    if (ps.every((p) => p.result)) return true;
  }
  return false;
}

test('semua sirkuit valid: panjang, radius, dan tidak bertumpuk', () => {
  for (const a of ARENAS) {
    const T = getTrack(a.id);
    assert.equal(T.warn.length, 0, a.id + ': ' + T.warn.join());
    assert.ok(T.len > 1800 && T.len < 4000, a.id);
    for (let i = 0; i < T.n; i++) assert.ok(Math.abs(1 / (T.k[i] || 1e-9)) > T.hw[i] + T.shoulder + 4, `${a.id} radius terlalu kecil di ${i}`);
    assert.equal(T.grid.length, 10);
    assert.ok(Math.max(...T.grid.map((g) => Math.abs(T.k[g.i]))) < 0.004, a.id + ': grid harus di jalan lurus');
  }
});

test('stat mobil & karakter adil', () => {
  for (const c of CARS) assert.equal(Object.values(c.game).reduce((a, b) => a + b), 350, c.id);
  for (const c of CREW) { assert.equal(Object.values(c.stat).reduce((a, b) => a + b), 25, c.id); assert.ok(SKILLS[c.skill].sig, c.id); }
  assert.equal(new Set(CREW.map((c) => c.skill)).size, CREW.length);
});

test('solo: balapan lengkap lawan 9 bot di semua arena', () => {
  for (const a of ARENAS) {
    const w = world({ solo: true });
    const p = new FakePlayer(w, 'a', 1);
    w.room.handle('a', { t: 'settings', s: { arena: a.id, laps: 2, bots: 9, diff: 'jalanan' } });
    w.room.handle('a', { t: 'start' });
    assert.ok(run(w, [p], 400), a.id + ' tidak selesai');
    const L = p.result.list;
    assert.equal(L.length, 10);
    assert.ok(L.every((r) => Number.isFinite(r.time)), a.id);
    const me = L.find((r) => r.pid === 'a');
    assert.ok(!me.dnf && me.best > 40 && me.time > 80, a.id);
    assert.ok(p.evs.some((e) => e.e === 'box') && p.evs.some((e) => e.e === 'use'), a.id + ': skill terpakai');
    for (let i = 1; i < 10; i++) assert.ok(L[i].time >= L[i - 1].time);
  }
});

test('LAN: 10 pemain balapan bareng, pemain ke-11 ditolak', () => {
  const w = world();
  const ps = Array.from({ length: 10 }, (_, i) => new FakePlayer(w, 'p' + i, i));
  assert.ok(ps.every((p) => p.ok));
  assert.equal(w.room.players.size, MAX_PLAYERS);
  assert.equal(w.room.add('p10', { name: 'telat' }), false);
  w.room.handle('p3', { t: 'start' });
  assert.equal(w.room.phase, 'lobby', 'yang bukan bos tidak boleh memulai');
  w.room.handle('p0', { t: 'settings', s: { arena: 'priok', laps: 2, bots: 9 } });
  w.room.handle('p0', { t: 'start' });
  assert.equal(w.room.racers.length, 10, 'bot tidak boleh melebihi 10 mobil');
  assert.ok(run(w, ps, 400));
  assert.equal(ps[4].seen.size, 10);
  assert.ok(ps[0].result.list.filter((r) => !r.dnf).length >= 9);
  assert.equal(new Set(ps[0].result.list.map((r) => r.pos)).size, 10);
  assert.equal(w.room.phase, 'lobby');
});

test('pemain putus lalu kembali: bot menggantikan sementara', () => {
  const w = world();
  const ps = [0, 1, 2].map((i) => new FakePlayer(w, 'p' + i, i));
  w.room.handle('p0', { t: 'settings', s: { arena: 'priok', laps: 2, bots: 0 } });
  w.room.handle('p0', { t: 'start' });
  const live = [...ps];
  for (let i = 0; i < 60 * 20; i++) { w.t += 1000 / 60; for (const p of live) p.step(1 / 60); w.room.tick(); }
  w.room.setOnline('p0', false); live.shift();
  assert.equal(w.room.host, 'p1', 'bos pindah');
  const r = w.room.racers.find((q) => q.pid === 'p0'), before = r.prog;
  for (let i = 0; i < 60 * 8; i++) { w.t += 1000 / 60; for (const p of live) p.step(1 / 60); w.room.tick(); }
  assert.ok(r.bot && r.prog > before + 100, 'bot melanjutkan');
  let sync = null;
  const old = w.box.get('p0');
  w.box.set('p0', (m) => { if (m.t === 'sync') sync = m; old(m); });
  w.room.resume('p0');
  assert.ok(sync && Math.abs(sync.prog - r.prog) < 1);
  Object.assign(ps[0].bot.c, sync.car); ps[0].goAt = sync.goAt;
  assert.ok(run(w, ps, 400));
  assert.ok(ps[1].result.list.find((q) => q.pid === 'p0').time > 60);
  assert.equal(r.bot, null, 'kendali kembali ke pemain');
});

test('Wi-Fi tersendat tidak mengakhiri balapan', () => {
  // Satu orang lawan bot: putus 20 detik, lalu kembali dan menyelesaikan balapan.
  const w = world(), a = new FakePlayer(w, 'p0', 0), idle = (s) => { for (let i = 0; i < 60 * s; i++) { w.t += 1000 / 60; w.room.tick(); } };
  w.room.handle('p0', { t: 'settings', s: { arena: 'priok', laps: 2, bots: 2 } }); w.room.handle('p0', { t: 'start' });
  for (let i = 0; i < 60 * 15; i++) { w.t += 1000 / 60; a.step(1 / 60); w.room.tick(); }
  w.room.setOnline('p0', false); idle(20); assert.equal(w.room.phase, 'race', 'balapan menunggu');
  let sync = null; const old = w.box.get('p0'); w.box.set('p0', (m) => { if (m.t === 'sync') sync = m; old(m); });
  w.room.resume('p0'); assert.ok(sync); Object.assign(a.bot.c, sync.car); a.goAt = sync.goAt;
  assert.ok(run(w, [a], 400)); assert.ok(!a.result.aborted && !a.result.list.find((q) => q.pid === 'p0').dnf);
  // Kalau kursinya sudah dihapus dan tidak ada orang lagi, balapan berhenti.
  w.room.handle('p0', { t: 'start' }); for (let i = 0; i < 60 * 12; i++) { w.t += 1000 / 60; a.step(1 / 60); w.room.tick(); }
  w.room.setOnline('p0', false); idle(2); w.room.remove('p0'); idle(4); assert.equal(w.room.phase, 'lobby');
});

test('masukan nakal dibersihkan', () => {
  const p = cleanProfile({ name: '<img src=x onerror=alert(1)>', car: '__proto__', crew: 'zzz', color: 'red;}', neon: 1, livery: {}, plate: '<b>' });
  assert.ok(!/[<>=()]/.test(p.name) && p.name.length <= 14);
  assert.equal(p.car, 'r34'); assert.equal(p.crew, 'raka'); assert.match(p.color, /^#[0-9a-f]{6}$/);
  const s = cleanSettings({ laps: 9999, bots: -4, arena: 'constructor', diff: 'x', skills: 'ya' });
  assert.deepEqual([s.laps, s.bots, s.arena, s.diff, s.skills], [20, 0, 'jakarta', 'jalanan', true]);
  assert.equal(cleanSettings({ laps: 'NaN' }).laps, 3);
});
