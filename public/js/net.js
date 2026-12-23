// Penghubung antara permainan dan ruang balap.
// LocalNet: ruang dijalankan langsung di browser (solo). RemoteNet: ruang ada di server (satu Wi-Fi).
import { Room } from '../../shared/room.js';
import { clamp } from '../../shared/mathx.js';

export class LocalNet {
  constructor(profile, settings) {
    this.local = true; this.clock = 1000; this.paused = false; this.q = []; this.pid = 'aku'; this.rtt = 0; this.status = 'on'; this.onmsg = this.onsnap = () => {};
    this.room = new Room({ solo: true, seed: (Math.random() * 2 ** 31) | 0, now: () => this.clock, send: (pid, m) => this.q.push(m) });
    this.room.add(this.pid, profile); this.send({ t: 'settings', s: settings });
  }
  now() { return this.clock; }
  send(m) { this.room.handle(this.pid, m); }
  state(buf) { this.room.state(this.pid, new DataView(buf)); }
  frame(dt) {
    if (this.paused) return;
    this.clock += dt * 1000; this.room.tick(); const q = this.q; this.q = [];
    for (const m of q) if (m instanceof ArrayBuffer) this.onsnap(new DataView(m)); else this.onmsg(m);
  }
  close() { this.onmsg = this.onsnap = () => {}; }
}

const TOK = 'aspal-liar-tok';
export class RemoteNet {
  // Laptop tuan rumah yang tertidur atau Wi-Fi yang hilang tidak memutus soket: ia hanya diam.
  // Jadi kalau beberapa ping beruntun tidak dijawab, anggap putus lalu sambung lagi. Dihitung per ping, bukan per detik,
  // supaya tab yang baru bangun dari latar belakang tidak salah sangka.
  static PING = 1500; static DIAM = 4; static SAMBUNG = 6000;
  constructor(profile) {
    this.local = false; this.profile = profile; this.pid = null; this.off = 0; this.rtt = 60; this.samples = []; this.tries = 0; this.status = 'sambung'; this.closed = false; this.onmsg = this.onsnap = this.onstatus = () => {};
    this.open();
  }
  now() { return performance.now() + this.off; }
  open() {
    if (this.closed) return;
    let ws; try { ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`); } catch { return this.retry(); }
    ws.binaryType = 'arraybuffer'; this.sunyi = 0; clearInterval(this.tm); clearTimeout(this.wt); this.wt = setTimeout(() => this.lepas(ws), RemoteNet.SAMBUNG);
    ws.onopen = () => { let tok; try { tok = sessionStorage.getItem(TOK); } catch { /* mode privat */ } ws.send(JSON.stringify({ t: 'hello', tok, p: this.profile })); };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return; this.sunyi = 0;
      if (typeof e.data !== 'string') { this.onsnap(new DataView(e.data)); return; }
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'pong') return this.pong(m);
      if (m.t === 'welcome') {
        this.pid = m.pid; this.info = m; this.tries = 0; this.samples = []; this.off = m.now - performance.now(); this.setStatus('on'); try { sessionStorage.setItem(TOK, m.tok); } catch { /* abaikan */ }
        clearTimeout(this.wt); clearInterval(this.tm); const p = () => this.send({ t: 'ping', c: performance.now() }); for (let i = 0; i < 6; i++) setTimeout(p, i * 120); this.tm = setInterval(() => { if (++this.sunyi > RemoteNet.DIAM) this.lepas(ws); else p(); }, RemoteNet.PING);
      }
      this.onmsg(m);
    };
    ws.onclose = (e) => { if (ws !== this.ws) return; clearInterval(this.tm); clearTimeout(this.wt); if (e.code === 4001) { this.closed = true; this.setStatus('tablain'); } else this.retry(); };
  }
  lepas(ws) { if (ws !== this.ws || this.closed) return; clearInterval(this.tm); clearTimeout(this.wt); this.ws = null; try { ws.close(); } catch { /* sudah tutup */ } this.retry(); }
  pong({ c, s }) {
    const t = performance.now(), rtt = t - c; this.samples.push({ rtt, off: s + rtt / 2 - t }); if (this.samples.length > 12) this.samples.shift();
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)); this.rtt += (rtt - this.rtt) * 0.2; this.off += this.samples.length < 7 ? best.off - this.off : clamp(best.off - this.off, -4, 4);
  }
  setStatus(s) { if (s !== this.status) { this.status = s; this.onstatus(s); } }
  retry() { if (this.closed) return; this.setStatus('putus'); clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), Math.min(4000, 400 * 1.6 ** this.tries++)); }
  send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  state(buf) { if (this.ws?.readyState === 1 && this.ws.bufferedAmount < 4096) this.ws.send(buf); }
  frame() {}
  close() { this.closed = true; clearInterval(this.tm); clearTimeout(this.rt); clearTimeout(this.wt); this.onmsg = this.onsnap = this.onstatus = () => {}; try { this.ws?.close(); } catch { /* sudah tutup */ } }
}
