// Uji keamanan server: berkas di luar game tidak boleh terbaca, dan pesan ngawur dari satu orang tidak boleh mengganggu pemain lain.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import net from 'node:net';
import wsLib from '../server/vendor/ws.cjs';
import { Hub } from '../server/hub.js';
import { start, stop } from '../server.js';
import { STATE_SIZE, MSG_STATE } from '../shared/proto.js';
import { RemoteNet } from '../public/js/net.js';

const { WebSocket } = wsLib;
let port;
before(async () => { port = await start(0); });
after(() => stop());

const get = (path, { method = 'GET', headers = {} } = {}) => new Promise((ok, fail) => {
  const r = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
    const b = []; res.on('data', (d) => b.push(d)); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: Buffer.concat(b) }));
  });
  r.on('error', fail); r.end();
});
// Pemain yang tersambung lewat jaringan sungguhan.
const dial = (opt = {}, path = '/ws') => new Promise((ok, fail) => {
  const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`, { origin: `http://127.0.0.1:${port}`, ...opt }), log = [];
  ws.on('message', (d, bin) => { if (!bin) log.push(JSON.parse(d)); });
  const say = (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m));
  const until = (t, ms = 3000) => new Promise((yes, no) => {
    const t0 = Date.now(), look = () => { const i = log.findIndex((m) => m.t === t); if (i >= 0) return yes(log.splice(i, 1)[0]); if (Date.now() - t0 > ms) return no(new Error('tidak ada balasan ' + t)); setTimeout(look, 5); }; look();
  });
  ws.on('open', () => ok({ ws, log, say, until }));
  ws.on('unexpected-response', (_, res) => fail(Object.assign(new Error('ditolak'), { status: res.statusCode })));
  ws.on('error', fail);
});
const join = async (name) => { const c = await dial(); c.say({ t: 'hello', p: { name } }); c.pid = (await c.until('welcome')).pid; return c; };

test('halaman game tersaji dengan aturan keamanan', async () => {
  const r = await get('/');
  assert.equal(r.status, 200);
  assert.match(r.headers['content-type'], /text\/html/);
  assert.match(r.headers['content-security-policy'], /default-src 'self'/);
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.equal((await get('/', { headers: { 'If-None-Match': r.headers.etag } })).status, 304);
  for (const [p, type] of [['/js/main.js', 'text/javascript'], ['/shared/room.js', 'text/javascript'], ['/css/app.css', 'text/css'], ['/img/kru-raka.webp', 'image/webp'], ['/models/raka.bin', 'application/octet-stream'], ['/audio/markas.m4a', 'audio/mp4']]) {
    const f = await get(p); assert.equal(f.status, 200, p); assert.ok(f.headers['content-type'].startsWith(type), p);
  }
});

test('berkas di luar folder game tidak bisa dibaca', async () => {
  for (const p of [
    '/../server.js', '/../package.json', '/%2e%2e/server.js', '/%2e%2e%2fserver.js', '/..%2fserver.js', '/..%5cserver.js', '/..\\server.js', '/js/../../server.js', '/shared/../server.js', '/shared/../package.json',
    '/shared/%2e%2e/server/hub.js', '/shared/..%2f..%2f..%2f..%2f..%2fetc/passwd', '/....//server.js', '//etc/passwd', '/%00', '/index.html%00.js', '/%', '/%ff', '/shared', '/shared/', '/js', '/js/', '/.', '/..', '/server.js', '/package.json', '/test/room.test.js', '/tools/potret.mjs',
  ]) { const r = await get(p); assert.equal(r.status, 404, p); assert.ok(r.body.length < 100, p); }
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) assert.equal((await get('/', { method })).status, 405, method);
});

test('potongan audio untuk Safari', async () => {
  const all = await get('/audio/markas.m4a'), n = all.body.length, ask = (Range) => get('/audio/markas.m4a', { headers: { Range } });
  const a = await ask('bytes=0-1'); assert.equal(a.status, 206); assert.equal(a.headers['content-range'], `bytes 0-1/${n}`); assert.deepEqual(a.body, all.body.subarray(0, 2));
  const b = await ask('bytes=-10'); assert.equal(b.status, 206); assert.deepEqual(b.body, all.body.subarray(n - 10));
  const c = await ask(`bytes=${n - 5}-${n + 500}`); assert.equal(c.status, 206); assert.equal(c.body.length, 5);
  assert.equal((await ask(`bytes=${n}-`)).status, 416); assert.equal((await ask('bytes=5-2')).status, 416); assert.equal((await ask('ngawur')).status, 200);
});

test('situs lain tidak bisa menyambung ke server', async () => {
  await assert.rejects(dial({ origin: 'http://situs-lain.example' }), { status: 403 });
  await assert.rejects(dial({ origin: 'bukan alamat' }), { status: 403 });
  await assert.rejects(dial({}, '/lain'), { status: 403 });
});

test('pesan rusak, kebesaran, dan banjir pesan hanya memutus pengirimnya', async () => {
  const good = await join('Baik'), alive = async () => { good.say({ t: 'ping', c: 7 }); assert.equal((await good.until('pong')).c, 7); };
  good.say({ t: 'create' }); const { code } = await good.until('joined');
  const bad = await dial();
  for (const m of ['', '{', 'null', '[]', '1', '"hello"', '{}', '{"t":1}', '{"t":null}', '{"t":"create"}', '{"t":"__proto__"}']) bad.say(m);
  bad.ws.send(Buffer.alloc(STATE_SIZE, 255)); bad.ws.send(Buffer.alloc(3));
  bad.say({ t: 'hello', p: null }); await bad.until('welcome'); await alive();
  const shut = new Promise((r) => bad.ws.on('close', r)); bad.say({ t: 'join', code: 'x'.repeat(9000) }); await shut; await alive();
  const flood = await join('Banjir'), end = new Promise((r) => flood.ws.on('close', r)); flood.ws.on('error', () => {});
  for (let i = 0; i < 3000 && flood.ws.readyState === 1; i++) flood.say({ t: 'rooms' });
  // Pembanjir terus mengirim: tanpa itu, kabar putus yang hilang di jaringan membuat ujungnya menunggu selamanya.
  const more = setInterval(() => flood.ws.readyState === 1 && flood.say({ t: 'rooms' }), 25); await end; clearInterval(more); await alive();
  const next = await join('Tamu'); next.say({ t: 'join', code: code.toLowerCase() }); await next.until('joined'); // ruangnya tetap bisa dimasuki
  next.ws.close(); good.ws.close();
});

test('orang ke-11 ditolak dan kursinya bisa dipakai lagi', async () => {
  const c = await Promise.all(Array.from({ length: 11 }, (_, i) => join('P' + i)));
  c[0].say({ t: 'create' }); const { code } = await c[0].until('joined');
  for (const p of c.slice(1, 10)) { p.say({ t: 'join', code }); await p.until('joined'); }
  c[10].say({ t: 'join', code }); assert.equal((await c[10].until('err')).code, 'full');
  c[4].say({ t: 'leave' }); await c[4].until('rooms'); c[10].say({ t: 'join', code }); await c[10].until('joined');
  for (const p of c) p.ws.close();
});

test('token rahasia pemain tidak bocor dan tidak bisa ditebak', async () => {
  const a = await dial(); a.say({ t: 'hello', p: { name: 'A' } }); const w = await a.until('welcome');
  assert.match(w.tok, /^[\w-]{24}$/);
  const b = await dial(); b.say({ t: 'hello', tok: w.pid, p: { name: 'B' } }); assert.notEqual((await b.until('welcome')).pid, w.pid, 'nomor pemain bukan token');
  for (const tok of [null, 0, {}, [], '__proto__', 'constructor']) { const c = await dial(); c.say({ t: 'hello', tok }); assert.notEqual((await c.until('welcome')).pid, w.pid); c.ws.close(); }
  a.say({ t: 'create' }); await a.until('joined'); b.say({ t: 'join', code: (await a.until('lobby')).code }); await b.until('joined');
  assert.ok(!JSON.stringify(b.log).includes(w.tok), 'token pemain lain tidak pernah dikirim');
  a.ws.close(); b.ws.close();
});

// Wi-Fi yang hilang tidak menutup sambungan, ia hanya berhenti mengantar. Perantara ini meniru itu di antara browser dan server.
test('Wi-Fi yang diam-diam mati terdeteksi, lalu pemain kembali ke kursinya', async () => {
  let mute = false; const pairs = new Set();
  const proxy = net.createServer((a) => {
    const b = net.connect(port, '127.0.0.1'), pair = [a, b]; pairs.add(pair);
    for (const [from, to] of [[a, b], [b, a]]) { from.on('data', (d) => { if (!mute) to.write(d); }); from.on('error', () => {}); from.on('close', () => { if (!mute) to.destroy(); }); }
  });
  await new Promise((r) => proxy.listen(0, '127.0.0.1', r)); const host = `127.0.0.1:${proxy.address().port}`, mem = new Map(), old = {};
  const fake = { location: { protocol: 'http:', host }, sessionStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }, WebSocket: class extends WebSocket { constructor(u) { super(u, { origin: `http://${host}` }); this.on('error', () => {}); } } };
  for (const k in fake) { old[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: fake[k], configurable: true, writable: true }); }
  const { PING, SAMBUNG } = RemoteNet; RemoteNet.PING = 40; RemoteNet.SAMBUNG = 250;
  const wait = async (f, what) => { const t0 = Date.now(); while (!f()) { if (Date.now() - t0 > 5000) assert.fail('terlalu lama: ' + what); await new Promise((r) => setTimeout(r, 5)); } return Date.now() - t0; };
  let n; try {
    const got = [], seen = []; n = new RemoteNet({ name: 'Tamu' }); n.onmsg = (m) => got.push(m); n.onstatus = (s) => seen.push(s);
    await wait(() => n.status === 'on', 'sambungan pertama'); const pid = n.pid; n.send({ t: 'create' }); await wait(() => got.some((m) => m.t === 'joined'), 'ruang dibuat'); const { code } = got.find((m) => m.t === 'joined');
    await new Promise((r) => setTimeout(r, 400)); assert.deepEqual(seen, ['on'], 'sambungan sehat tidak pernah dianggap putus');
    mute = true; const ms = await wait(() => n.status === 'putus', 'putus terdeteksi'); assert.ok(ms >= 100, `jangan terburu-buru (${ms} ms)`);
    await new Promise((r) => setTimeout(r, 600)); assert.equal(n.status, 'putus'); got.length = 0; mute = false;
    await wait(() => n.status === 'on', 'menyambung lagi'); assert.equal(n.pid, pid, 'kursi yang sama');
    await wait(() => got.some((m) => m.t === 'joined' || m.t === 'lobby'), 'kembali ke ruang'); assert.ok(got.some((m) => m.code === code), 'ruang yang sama');
  } finally {
    n?.close(); Object.assign(RemoteNet, { PING, SAMBUNG }); for (const k in fake) if (old[k]) Object.defineProperty(globalThis, k, old[k]); else delete globalThis[k];
    for (const p of pairs) for (const s of p) s.destroy(); proxy.close();
  }
});

// Soket tiruan: ribuan pesan ngawur langsung ke penghubung, tanpa menunggu jaringan.
class Fake extends EventEmitter {
  constructor(hub) { super(); this.readyState = 1; this.bufferedAmount = 0; this.sent = []; this.dead = false; hub.connect(this); }
  send(m) { if (typeof m === 'string') this.sent.push(JSON.parse(m)); }
  ping() {} close() { this.kill(); } terminate() { this.kill(); }
  kill() { if (!this.dead) { this.dead = true; this.readyState = 3; this.emit('close'); } }
  say(m) { this.emit('message', Buffer.from(JSON.stringify(m)), false); }
  last(t) { return this.sent.filter((m) => m.t === t).at(-1); }
}

test('ribuan isi pesan ngawur tidak pernah menjatuhkan server', () => {
  const hub = new Hub(() => ({ ips: [], port: 0 })), socks = [], errors = [], e0 = console.error; console.error = (...a) => errors.push(a.map(String).join(' '));
  try {
    const add = (p) => { const s = new Fake(hub); socks.push(s); s.say({ t: 'hello', p }); return s; };
    const host = add({ name: 'Bos' }); host.say({ t: 'create' }); const { code } = host.last('joined'), room = hub.rooms.get(code);
    const V = [null, true, 0, -1, 2.5, 1e308, '', 'a', '__proto__', 'constructor', 'toString', 'hasOwnProperty', 'x'.repeat(2000), '<img src=x onerror=alert(1)>', [], [[]], {}, { toString: 1, valueOf: 1 }, { length: 1e9 }, { __proto__: null, a: { b: 1 } }];
    const msgs = [];
    for (const v of V) {
      for (const t of ['ping', 'join', 'ready', 'emote', 'kick', 'use', 'settings', 'profile', 'loaded', 'rooms', v]) msgs.push({ t, c: v, code: v, on: v, id: v, pid: v, slot: v, s: v, p: v });
      for (const k of ['arena', 'laps', 'bots', 'diff', 'skills']) msgs.push({ t: 'settings', s: { [k]: v } });
      for (const k of ['name', 'crew', 'car', 'color', 'neon', 'livery', 'plate']) msgs.push({ t: 'profile', p: { [k]: v } }, { t: 'join', code, p: { [k]: v } });
      msgs.push({ t: 'create', name: v, p: v }, { t: 'hello', p: v, tok: v });
    }
    // Tamu nakal, lalu tuan rumah nakal, di lobi dan di tengah balapan. Tiap soket hanya boleh ~100 pesan cepat, jadi ganti soket.
    const spray = (enter) => { for (let i = 0; i < msgs.length; i += 80) { const s = add({ name: 'Nakal' }); enter(s); for (const m of msgs.slice(i, i + 80)) s.say(m); s.kill(); for (const c of [...hub.cl.values()]) if (!c.ws) hub.forget(c); } };
    spray((s) => s.say({ t: 'join', code })); spray((s) => s.say({ t: 'create' }));
    for (const v of V) add(v).kill();
    assert.ok(hub.rooms.has(code), 'ruang orang lain tetap ada'); assert.equal(room.players.get(hub.tok.get(host.last('welcome').tok))?.name, 'Bos');
    host.say({ t: 'start' }); assert.equal(room.phase, 'load'); room.tick(); host.say({ t: 'loaded' }); room.tick();
    for (const f of [NaN, Infinity, -Infinity, 1e38, -1e38]) { const b = new DataView(new ArrayBuffer(STATE_SIZE)); b.setUint8(0, MSG_STATE); b.setFloat64(1, f); for (const o of [11, 15, 19]) b.setFloat32(o, f); host.emit('message', b.buffer, true); b.setFloat64(1, 1); host.emit('message', b.buffer, true); room.tick(); }
    spray((s) => s.say({ t: 'join', code }));
    assert.ok(hub.rooms.has(code)); assert.notEqual(room.phase, 'lobby');
    // Yang disebarkan ke pemain lain selalu nilai yang sah.
    host.say({ t: 'abort' }); const L = room.lobbyState(); assert.match(L.settings.arena, /^[a-z]+$/); assert.ok(L.settings.laps >= 1 && L.settings.laps <= 20 && L.settings.bots >= 0 && L.settings.bots <= 9);
    assert.deepEqual(errors, [], 'tidak ada kesalahan yang harus diredam');
  } finally { console.error = e0; hub.stop(); for (const s of socks) s.kill(); }
});
