// Penghubung pemain dan ruang balap lewat WebSocket.
import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { Room, cleanName, cleanProfile } from '../shared/room.js';
import { MSG_STATE, STATE_SIZE } from '../shared/proto.js';

const GRACE = 45000; // lama pemain yang terputus masih dianggap di dalam ruang
const MAX_ROOMS = 16;
const now = () => performance.now();

export class Hub {
  constructor(info) {
    this.info = info;
    this.cl = new Map(); // pid -> klien
    this.tok = new Map(); // token rahasia -> pid
    this.rooms = new Map();
    this.n = 1;
    this.loop = setInterval(() => this.tick(), 1000 / 60);
    this.beat = setInterval(() => this.heartbeat(), 5000);
  }
  get size() { return this.cl.size; }
  stop() { clearInterval(this.loop); clearInterval(this.beat); }

  tick() {
    for (const r of this.rooms.values()) {
      try { r.tick(); } catch (e) { console.error('Kesalahan di ruang', r.code, e); this.closeRoom(r); }
    }
  }

  heartbeat() {
    const t = now();
    for (const c of this.cl.values()) {
      if (c.ws) {
        if (!c.alive) c.ws.terminate(); else { c.alive = false; try { c.ws.ping(); } catch { /* akan ditutup */ } }
      } else if (t - c.lostAt > GRACE) this.forget(c);
    }
  }

  connect(ws) {
    let c = null, tokens = 90, last = now(), bad = 0;
    ws.binaryType = 'arraybuffer';
    const hello = setTimeout(() => { if (!c) ws.terminate(); }, 8000);
    ws.on('pong', () => { if (c) c.alive = true; });
    ws.on('error', () => {});
    ws.on('close', () => { clearTimeout(hello); if (c && c.ws === ws) this.lost(c); });
    ws.on('message', (data, bin) => {
      // Batas laju pesan: cukup untuk 30 posisi per detik ditambah tombol, tidak cukup untuk membanjiri.
      const t = now();
      tokens = Math.min(120, tokens + (t - last) * 0.09); last = t;
      if (--tokens < 0) { if (++bad > 400) ws.terminate(); return; }
      if (bin) {
        if (c?.room && data.byteLength === STATE_SIZE) { const v = new DataView(data); if (v.getUint8(0) === MSG_STATE) c.room.state(c.pid, v); }
        return;
      }
      let m;
      try { m = JSON.parse(Buffer.from(data).toString('utf8')); } catch { return; }
      if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
      // Pesan dari satu orang tidak pernah boleh menjatuhkan server untuk yang lain.
      try {
        if (!c) { if (m.t === 'hello') c = this.hello(ws, m); return; }
        c.alive = true;
        this.message(c, m);
      } catch (e) { console.error('Pesan ditolak:', e); ws.terminate(); }
    });
  }

  send(c, m) {
    const ws = c.ws;
    if (!ws || ws.readyState !== 1) return;
    if (m instanceof ArrayBuffer) { if (ws.bufferedAmount < 65536) ws.send(m, { binary: true }); return; } // lewati snapshot kalau Wi-Fi macet
    ws.send(JSON.stringify(m));
  }

  hello(ws, m) {
    const old = typeof m.tok === 'string' ? this.cl.get(this.tok.get(m.tok)) : null;
    let c = old;
    if (c) { if (c.ws && c.ws !== ws) { const o = c.ws; c.ws = null; try { o.close(4001, 'dibuka di tab lain'); } catch { /* sudah tutup */ } } }
    else {
      c = { pid: 'p' + this.n++, tok: crypto.randomBytes(18).toString('base64url'), room: null };
      this.cl.set(c.pid, c); this.tok.set(c.tok, c.pid);
    }
    c.ws = ws; c.alive = true; c.profile = cleanProfile(m.p);
    this.send(c, { t: 'welcome', pid: c.pid, tok: c.tok, ...this.info(), room: c.room?.code ?? null, now: now() });
    if (c.room) { c.room.lobby(); c.room.resume(c.pid); this.send(c, c.room.lobbyState()); } else this.list(c);
    return c;
  }

  lost(c) {
    c.ws = null; c.lostAt = now();
    if (!c.room) return this.forget(c);
    c.room.setOnline(c.pid, false);
    this.listAll();
  }
  forget(c) { this.leave(c); this.cl.delete(c.pid); this.tok.delete(c.tok); }

  roomList() {
    return [...this.rooms.values()].filter((r) => [...r.players.values()].some((p) => p.online))
      .map((r) => ({ code: r.code, name: r.name, n: r.players.size, phase: r.phase, arena: r.settings.arena, laps: r.settings.laps }));
  }
  list(c) { this.send(c, { t: 'rooms', list: this.roomList() }); }
  listAll() { for (const c of this.cl.values()) if (!c.room) this.list(c); }

  message(c, m) {
    switch (m.t) {
      case 'ping': return this.send(c, { t: 'pong', c: typeof m.c === 'number' ? m.c : 0, s: now() });
      case 'rooms': return this.list(c);
      case 'create': {
        if (this.rooms.size >= MAX_ROOMS) return this.send(c, { t: 'err', m: 'Terlalu banyak ruang yang buka. Gabung ke salah satunya saja.' });
        this.leave(c);
        c.profile = cleanProfile(m.p ?? c.profile);
        const code = this.newCode();
        const room = new Room({
          code, name: cleanName(m.name, 20) || `Markas ${c.profile.name}`, seed: crypto.randomInt(1, 2 ** 31), now,
          send: (pid, msg) => { const q = this.cl.get(pid); if (q) this.send(q, msg); },
        });
        room.onKick = (pid) => { const q = this.cl.get(pid); if (q) q.room = null; };
        this.rooms.set(code, room);
        return this.enter(c, room);
      }
      case 'join': {
        const room = this.rooms.get(typeof m.code === 'string' ? m.code.toUpperCase() : '');
        if (!room) return this.send(c, { t: 'err', m: 'Ruang tidak ditemukan. Cek lagi kodenya.', code: 'noroom' });
        if (c.room === room) return this.send(c, room.lobbyState());
        this.leave(c);
        c.profile = cleanProfile(m.p ?? c.profile);
        return this.enter(c, room);
      }
      case 'leave': this.leave(c); return this.list(c);
      default: if (c.room) c.room.handle(c.pid, m);
    }
  }

  enter(c, room) {
    c.room = room;
    if (!room.add(c.pid, c.profile)) { c.room = null; this.send(c, { t: 'err', m: 'Ruang sudah penuh (maksimal 10 orang).', code: 'full' }); return; }
    this.send(c, { t: 'joined', code: room.code });
    this.listAll();
  }

  leave(c) {
    const r = c.room;
    if (!r) return;
    c.room = null;
    r.remove(c.pid);
    if (r.players.size === 0) this.rooms.delete(r.code);
    this.listAll();
  }

  closeRoom(r) {
    for (const p of r.players.values()) { const c = this.cl.get(p.pid); if (c) { c.room = null; this.send(c, { t: 'err', m: 'Ruang bermasalah dan ditutup. Buat ruang baru ya.', code: 'closed' }); } }
    this.rooms.delete(r.code);
    this.listAll();
  }

  newCode() {
    const A = 'ABCDEFGHJKLMNPRSTUVWXYZ';
    for (;;) {
      let s = '';
      for (let i = 0; i < 4; i++) s += A[crypto.randomInt(A.length)];
      if (!this.rooms.has(s)) return s;
    }
  }
}
