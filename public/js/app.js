// Inti aplikasi: alur layar, putaran gambar, sambungan solo/Wi-Fi, dan daur hidup balapan.
import { Pipeline, PRESETS } from './gfx/pipeline.js';
import { loadFonts } from './gfx/textures.js';
import { Garage } from './ui/garage.js';
import { Input } from './game/input.js';
import { CAMS } from './game/camera.js';
import { BANTU } from './game/assist.js';
import { Hud, esc } from './game/hud.js';
import { Race } from './game/race.js';
import { LocalNet, RemoteNet } from './net.js';
import { Sound } from './audio/sound.js';
import { SCREENS } from './ui/screens.js';
import { breathe, el, icon, moveFocus, portrait } from './ui/dom.js';
import { setLang, t } from './i18n.js';
import { EMOTES } from './ui/icons.js';
import { touchUi } from './ui/touch.js';
import { Store, rankOf } from './store.js';
import { cleanProfile } from '../../shared/room.js';
import { CREW } from '../../shared/crew.js';
import { ARENA } from '../../shared/arenas.js';

const $ = (id) => document.getElementById(id), LEVELS = ['rendah', 'sedang', 'tinggi', 'ultra'], LOCAL = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/;
// Versi web statis (tools/situs.mjs) tidak punya server Wi-Fi. Tombol Kembali hanya dijaga kalau game membuka jendelanya sendiri, bukan saat ditempel di halaman lain.
const SOLO_SAJA = 'solo' in document.documentElement.dataset, MANDIRI = window.self === window.top;
const PTS = [100, 70, 50, 35, 25, 18, 12, 8, 5, 3], GALAK = { santai: 0.8, jalanan: 1, brutal: 1.4 };

export class App {
  constructor() {
    this.layer = $('layer'); this.ui = $('ui'); this.modal = $('modal'); this.store = new Store(); this.opt = this.store.opt; this.input = new Input(); this.sound = this.audio = new Sound(this.opt); this.hud = new Hud(this); this.portrait = portrait; this.clean = cleanProfile; this.labels();
    this.net = null; this.race = null; this.ready = false; this.pend = []; this.rid = 0; this.mode = 'boot'; this.scr = null; this.rooms = []; this.lobby = null; this.isLocal = LOCAL.test(location.hostname); this.soloSaja = SOLO_SAJA; this.canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !matchMedia('(display-mode: fullscreen)').matches; this.last = performance.now(); this.slow = 0; this.setTouch(); this.wire();
  }
  setTouch() { const o = this.opt.touch; this.touch = o === 'on' || (o === 'auto' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches))); this.input.autoGas = this.touch && this.opt.autoGas; this.input.touch.on = this.touch; }

  // ---------- menyalakan ----------
  pickPreset() {
    const q = this.opt.q; if (q !== 'auto') return q; if (this.store.autoQ) return this.store.autoQ; let name = ''; try { const c = document.createElement('canvas').getContext('webgl2'), x = c.getExtension('WEBGL_debug_renderer_info'); name = c.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : c.RENDERER) || ''; c.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* tidak terbaca */ }
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 'rendah'; if (matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent)) return /Apple|Adreno.{0,8}(6[4-9]\d|7\d\d|8\d\d)|Immortalis|Mali-G(7[1-9]|6[1-9]\d|7\d\d)|Xclipse/i.test(name) ? 'sedang' : 'rendah'; return /Intel.*(HD|UHD)|Mali|Adreno/i.test(name) ? 'sedang' : 'tinggi';
  }
  presetLabel() { return t(PRESETS[this.pipe?.name || this.pickPreset()].label); }
  // Teks di luar layar menu: judul tab dan ajakan memiringkan HP.
  labels() { document.title = t('ASPAL LIAR — Balap Berandalan Neo-Nusantara 2099'); const b = $('tegak'); b.querySelector('b').textContent = t('Miringkan HP-mu'); b.querySelector('p').textContent = t('Setirnya lebih enak dalam posisi rebah.'); $('tegakok').textContent = t('Main tegak saja'); }
  lang(l) { if (l === this.opt.lang) return; this.opt.lang = setLang(l); this.store.save(); this.labels(); const s = this.scr; this.show(s); if (s === 'awal') { this.cur.progress(this.bootK); if (this.booted) this.cur.ready(); } this.ui.querySelector(`[data-lang="${l}"]`)?.focus({ preventScroll: true }); }

  async boot() {
    this.show('awal'); const step = async (k) => { this.bootK = k; this.cur.progress(k); await breathe(); }; for (const c of CREW) new Image().src = portrait(c.id); await step(0.08); await loadFonts(); await step(0.2);
    this.pipe = new Pipeline($('gl'), this.pickPreset()); this.pipe.renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.dialog(`<h3 class="gr">${t('Kartu grafis ngos-ngosan')}</h3><p>${t('Gambarnya terhenti. Muat ulang, lalu turunkan kualitas gambar di Setelan.')}</p><button type="button" class="btn" data-a="muat">${t('Muat ulang')}</button>`); }); await step(0.4);
    this.garage = new Garage(this.pipe); this.garage.build(); await step(0.85); this.garage.setCar(this.store.prof); this.garage.setChar(this.store.prof.crew); await step(0.95); this.garage.frame(0.016); await step(1); this.mode = 'garasi'; this.booted = true; this.cur.ready(); this.checkTall(); requestAnimationFrame(this.loop);
  }
  enter() { // sentuhan pertama: suara boleh menyala mulai sekarang
    this.sound.unlock(); this.sound.play('start', 0.8); this.sound.music('markas'); if (this.touch) this.full(true); if (MANDIRI) { history.replaceState({ r: 0 }, ''); history.pushState({ r: 1 }, ''); } const h = location.hash.slice(1).toUpperCase(); if (!SOLO_SAJA && /^[A-Z]{4}$/.test(h)) { history.replaceState({ r: 1 }, '', location.pathname); this.joinCode = h; this.goLan(); } else this.show('rumah');
  }

  wire() {
    const I = this.input, R = () => (this.race && this.ready ? this.race : null); I.on('sig', () => R()?.use('sig')); I.on('item', () => R()?.use('item')); I.on('cam', () => this.nextCam()); I.on('reset', () => R()?.reset()); I.on('pause', () => (this.modal.firstChild ? this.closeModal() : R() ? this.pause() : this.back())); I.on('bisu', () => this.mute()); I.on('layar', () => this.full()); I.on('emote', (i) => this.emote(i));
    document.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (!b) return; this.click(); if (b.dataset.lang) return this.lang(b.dataset.lang); const a = b.dataset.a; if (a === 'balik') this.back(); else if (a === 'markas') this.home(); else if (a === 'bisu') { this.mute(); b.innerHTML = icon(this.opt.mute ? 'bisu' : 'suara'); } else if (a === 'layar') this.full(); else if (a === 'identitas') this.identity(); else if (a === 'muat') location.reload(); else if (a === 'tutup') this.closeModal(); else if (a === 'hapus') this.ask(t('Hapus semua data?'), t('Rekor lap, REP, dan setelan di perangkat ini akan hilang.'), t('Hapus'), () => { this.store.wipe(); location.reload(); }); }, true);
    addEventListener('keydown', (e) => { const d = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.code]; if (!d || I.active || (e.target instanceof HTMLInputElement && (e.target.type !== 'range' || d === 'left' || d === 'right') && d !== 'up' && d !== 'down')) return; e.preventDefault(); moveFocus(d); });
    let rz = 0; const fit = () => { clearTimeout(rz); rz = setTimeout(() => { if (!this.pipe) return; this.pipe.resize(); this.checkTall(); if (this.net?.paused && this.race && this.ready) this.pipe.render(this.race.scene, this.race.rig.cam, this.race.me.c); }, 80); }; addEventListener('resize', fit); addEventListener('orientationchange', fit); window.visualViewport?.addEventListener('resize', fit);
    document.addEventListener('visibilitychange', () => { this.sound.hidden(document.hidden); if (document.hidden) { this.input.release(); if (R() && this.net?.local && this.race.phase !== 'fin' && !this.net.paused) this.pause(); } this.last = performance.now(); });
    addEventListener('popstate', () => { if (!MANDIRI) return; history.pushState({ r: 1 }, ''); if (this.modal.firstChild) this.closeModal(); else if (R()) this.pause(); else this.back(); }); for (const n of ['contextmenu', 'gesturestart', 'dragstart']) document.addEventListener(n, (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
    $('tegakok').onclick = () => { this.tallOk = true; this.checkTall(); }; addEventListener('pagehide', () => this.store.save());
  }
  checkTall() { $('tegak').classList.toggle('ada', this.touch && !this.tallOk && innerHeight > innerWidth * 1.05); }

  // ---------- putaran gambar ----------
  loop = (t) => {
    requestAnimationFrame(this.loop); const dt = Math.min(0.1, Math.max(0.001, (t - this.last) / 1000)); this.last = t; if (document.hidden) return; this.net?.frame(dt); this.padNav();
    if (this.mode === 'garasi') this.garage.frame(dt); else if (this.mode === 'balap' && this.ready && !this.net?.paused) this.race.frame(dt); else return; this.pipe.adapt(dt * 1000);
    if (this.opt.q === 'auto' && this.mode === 'balap') { this.slow = this.pipe.scale <= this.pipe.q.minScale + 0.01 && this.pipe.ft > 25 ? this.slow + dt : Math.max(0, this.slow - dt); if (this.slow > 5) { this.slow = -1e9; const i = LEVELS.indexOf(this.pipe.name); if (i > 0) { this.lower = LEVELS[i - 1]; this.store.autoQ = this.lower; this.store.save(); } } }
  };
  padNav() { if (this.input.active) return; const g = this.input.gamepad(); if (!g) return; const p = this.input.pad, b = (i) => p.buttons[i]?.pressed, y = p.axes[1] || 0, x = p.axes[0] || 0, d = b(12) || y < -0.6 ? 'up' : b(13) || y > 0.6 ? 'down' : b(14) || x < -0.6 ? 'left' : b(15) || x > 0.6 ? 'right' : b(0) ? 'ok' : b(1) ? 'back' : null, now = performance.now(); if (d !== this.pd) { this.pd = d; this.pt = now + 380; } else if (!d || now < this.pt || d === 'ok' || d === 'back') return; else this.pt = now + 140; if (d === 'ok') document.activeElement?.click?.(); else if (d === 'back') { if (this.modal.firstChild) this.closeModal(); else this.back(); } else if (d) moveFocus(d); }
  setPreset(n) { if (this.pipe.name === n) return; this.pipe.setPreset(n); this.garage.enter(); }

  // ---------- layar ----------
  show(name, arg) {
    const o = this.cur; if (o?.off) o.off(); const c = (this.cur = SCREENS[name](this, arg)); this.scr = name; this.ui.replaceChildren(c.el); if (this.mode === 'garasi') { if (name !== 'hasil') this.garage.setPodium(null); if (c.view) this.garage.setView(c.view); } if (this.input.last !== 'touch' && !this.touch) (c.el.querySelector('.utama') || c.el.querySelector('.kaki .btn'))?.focus({ preventScroll: true });
    if ((name === 'lan' || name === 'lobi') && !this.net) this.goLan();
  }
  clearUi() { this.cur?.off?.(); this.cur = null; this.scr = 'balap'; this.ui.replaceChildren(); }
  back() {
    const s = this.scr; if (s === 'rumah' || s === 'awal' || s === 'muat' || s === 'balap') return; if (this.cur?.back) return this.show(this.cur.back === 'lobi' && !this.lobby ? 'lan' : this.cur.back);
    if (s === 'lobi') return this.ask(t('Keluar dari ruang?'), t('Kursimu akan dikosongkan.'), t('Keluar'), () => { this.net?.send({ t: 'leave' }); this.lobby = null; this.show('lan'); }); if (s === 'hasil' && this.net && !this.net.local) return this.show(this.lobby ? 'lobi' : 'lan'); this.home();
  }
  home() { if (this.lobby && this.net && !this.net.local) this.net.send({ t: 'leave' }); this.closeNet(); this.lobby = null; this.show('rumah'); }
  click() { this.sound.play('klik', 0.5); }
  toast(s, bad) { const p = el(`<p class="${bad ? 'buruk' : ''}">${esc(s)}</p>`), b = $('toast'); b.append(p); while (b.children.length > 3) b.firstChild.remove(); setTimeout(() => p.remove(), 3200); if (bad) this.sound.play('deny', 0.6); }
  dialog(html, onclose) { this.modal.replaceChildren(el(`<div class="tirai"><div class="kotak" role="dialog" aria-modal="true">${html}</div></div>`)); this.onclose = onclose; const f = this.modal.querySelector('input, .btn'); if (!this.touch) f?.focus(); return this.modal.firstChild; }
  closeModal() { if (!this.modal.firstChild) return; this.modal.replaceChildren(); const f = this.onclose; this.onclose = null; f?.(); }
  ask(q, d, yes, fn) { const m = this.dialog(`<h3 class="gr">${esc(q)}</h3><p>${esc(d)}</p><button type="button" class="btn pink" data-y>${esc(yes)}</button><button type="button" class="btn b2" data-a="tutup">${t('Batal')}</button>`, this.onclose); m.querySelector('[data-y]').onclick = () => { this.onclose = null; this.closeModal(); fn(); }; }
  identity(then) {
    const p = this.store.prof, m = this.dialog(`<h3 class="gr">${t('Siapa namamu?')}</h3><form style="display:contents"><div class="br"><span>${t('Nama jalanan')}<small>${t('Maksimal 14 huruf')}</small></span><input type="text" name="n" maxlength="14" value="${esc(p.name)}" autocomplete="off" spellcheck="false"></div><div class="br"><span>${t('Plat nomor')}</span><input type="text" name="p" maxlength="10" value="${esc(p.plate)}" autocomplete="off" spellcheck="false" style="text-transform:uppercase"></div><button class="btn" type="submit">${t('Simpan')}</button></form>`), f = m.querySelector('form'); f.n.select?.();
    f.onsubmit = (e) => { e.preventDefault(); Object.assign(p, cleanProfile({ ...p, name: f.n.value.trim() || p.name, plate: f.p.value })); this.store.named = true; this.store.save(); this.garage.setCar(p); this.sendProfile(); this.closeModal(); if (then) then(); else if (this.scr === 'rumah' || this.scr === 'setelan') this.show(this.scr); };
  }
  applyOpt(k) { this.store.save(); if (k === 'music' || k === 'sfx') this.sound.vol(); else if (k === 'q') { this.store.autoQ = null; this.setPreset(this.pickPreset()); } else if (k === 'touch' || k === 'autoGas' || k === 'steer') { this.setTouch(); this.checkTall(); } if (k !== 'music') this.click(); else return; }
  saveOpt() { this.store.save(); }
  mute() { this.opt.mute = !this.opt.mute; this.sound.vol(); this.store.save(); if (this.race) this.toast(t(this.opt.mute ? 'Suara mati' : 'Suara nyala')); }
  full(on) { const d = document, e = d.documentElement, is = d.fullscreenElement || d.webkitFullscreenElement; if (is && on) return; try { if (is) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const p = (e.requestFullscreen || e.webkitRequestFullscreen)?.call(e, { navigationUI: 'hide' }); p?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {}); } } catch { /* tidak didukung */ } }

  // ---------- sambungan ----------
  bindNet(n) { this.net = n; n.onmsg = (m) => this.onmsg(m); n.onsnap = (v) => { if (this.race && this.ready && this.race.phase !== 'load') this.race.onsnap(v); }; n.onstatus = (s) => this.onstatus(s); }
  closeNet() { this.net?.close(); this.net = null; this.rooms = []; }
  sendProfile() { if (this.net && !this.net.local) { this.net.profile = this.store.prof; this.net.send({ t: 'profile', p: this.store.prof }); } }
  goLan() { const go = () => { if (!this.net || this.net.local || this.net.closed) { this.closeNet(); this.lobby = null; this.bindNet(new RemoteNet(this.store.prof)); } this.show(this.lobby ? 'lobi' : 'lan'); }; if (!this.store.named) { this.show('rumah'); this.identity(go); } else go(); }
  lanUrl(code) { const i = this.net?.info; let h = location.host; if (this.isLocal && i?.ips?.length) h = `${i.ips[(this.ipi || 0) % i.ips.length]}:${i.port}`; return `${location.protocol}//${h}/${code ? `#${code}` : ''}`; }
  onstatus(s) { if (this.scr === 'lan') this.cur.update(); if (s === 'putus' && (this.lobby || this.race)) this.banner(t('Koneksi putus. Mencoba nyambung lagi…')); else if (s === 'on' || s === 'tablain') this.banner(s === 'tablain' ? t('Permainan ini dibuka di tab lain.') : ''); }
  banner(s) { this.bn?.remove(); this.bn = null; if (s) { this.bn = el(`<div class="spanduk" role="alert">${esc(s)}</div>`); document.body.append(this.bn); } }

  onmsg(m) {
    switch (m.t) {
      case 'welcome': if (!m.room && this.lobby) { this.lobby = null; if (this.race) this.endRace(); this.closeModal(); this.toast(t('Ruangnya sudah tutup.'), 1); this.show('lan'); } if (this.scr === 'lan') this.cur.update(); if (this.joinCode && !m.room) this.net.send({ t: 'join', code: this.joinCode, p: this.store.prof }); this.joinCode = null; break;
      case 'rooms': this.rooms = m.list; if (this.scr === 'lan') this.cur.update(); break;
      case 'joined': this.sound.play('start', 0.6); if (this.wantRoom) { this.wantRoom = false; this.net.send({ t: 'settings', s: this.store.room }); } break;
      case 'err': this.toast(t(m.m), 1); this.wantRoom = false; if (m.code === 'closed') { this.lobby = null; if (this.race) this.endRace(); this.show('lan'); } break;
      case 'lobby': if (this.net.local) break; { const first = !this.lobby, n = this.lobby?.players.length || 0; this.lobby = m; if (this.scr === 'lan' || (first && this.scr === 'rumah')) this.show('lobi'); else if (this.scr === 'lobi') { this.cur.update(m); if (m.players.length > n) this.sound.play('ding', 0.6); } } break;
      case 'kicked': this.lobby = null; if (this.race) this.endRace(); this.closeModal(); this.show('lan'); this.toast(t('Kamu dikeluarkan tuan rumah.'), 1); break;
      case 'load': if (m.resume && this.race && this.ready && this.race.info.no === m.no) { this.net.send({ t: 'loaded' }); break; } this.loadRace(m); break;
      case 'result': this.result(m); break;
      case 'emote': if (this.scr === 'lobi') { this.cur.say(m.pid, EMOTES[m.id] ? t(EMOTES[m.id]) : ''); this.sound.play('emote', 0.6); break; } // jatuh ke bawah
      default: if (this.race) { if (this.ready) { this.race.onmsg(m); if (m.t === 'count' || m.t === 'sync') this.clearWait(); } else this.pend.push(m); }
    }
  }
  emote(i) { if (this.net && i >= 0 && i < EMOTES.length) this.net.send({ t: 'emote', id: i }); }

  // ---------- balapan ----------
  startSolo() { this.closeNet(); this.lobby = null; const n = new LocalNet(this.store.prof, this.store.solo); this.bindNet(n); n.send({ t: 'start' }); n.frame(0.001); }
  async loadRace(m) {
    const id = ++this.rid; this.closeModal(); if (this.race) this.dropRace(); if (this.lower) { this.setPreset(this.lower); this.lower = null; this.slow = 0; } this.mode = 'muat'; this.ready = false; this.pend = []; this.show('muat', m); const scr = this.cur; this.sound.music(null); this.sound.preload(ARENA[m.arena].music); this.garage.leave(); await breathe(); if (id !== this.rid) return;
    const race = (this.race = new Race(this, m)); try { await race.build(async (k) => { if (id !== this.rid) throw STOP; scr.progress(k); await breathe(); }); } catch (e) { if (this.race === race) this.dropRace(); if (e === STOP || id !== this.rid) return; console.error(e); this.mode = 'garasi'; this.garage.enter(); this.toast(t('Arena gagal dimuat. Coba kualitas gambar lebih rendah.'), 1); if (this.net && !this.net.local) this.net.send({ t: 'leave' }); this.lobby = null; this.home(); return; }
    if (id !== this.rid) return; this.ready = true; this.mode = 'balap'; this.pipe.tenang(); this.last = performance.now(); this.sound.raceBegin(race); this.clearUi(); this.ui.append(el(`<div class="tunggu">${t('Menunggu pembalap lain…')}</div>`)); const q = this.pend; this.pend = []; for (const x of q) this.onmsg(x); if (this.net?.local) this.clearWait(); this.checkTall();
  }
  clearWait() { this.ui.querySelector('.tunggu')?.remove(); if (this.race) this.sound.music(ARENA[this.race.info.arena].music); }
  dropRace() { const r = this.race; this.race = null; this.ready = false; this.hud.end(); try { r?.dispose(); } catch { /* belum selesai dirakit */ } this.input.active = false; this.input.release(); this.sound.raceEnd(); }
  endRace() { this.rid++; this.dropRace(); this.closeModal(); this.mode = 'garasi'; this.garage.enter(); this.garage.setCar(this.store.prof); this.garage.setChar(this.store.prof.crew); this.sound.music('markas'); }
  result(m) {
    const r = this.ready ? this.race : null, me = r ? m.list.find((q) => q.rid === r.info.you) : null, stats = r?.stats, S = this.store, local = this.net?.local; let gain = 0, record = false;
    if (m.aborted) { this.endRace(); this.toast(t('Balapan dihentikan tuan rumah.')); this.show(this.lobby ? 'lobi' : 'lan'); return; }
    if (me) { const b = S.best[m.arena]; if (me.best && (!b || me.best < b.t)) { S.best[m.arena] = { t: me.best, car: me.car }; record = true; } S.races++; if (me.pos === 1 && !me.dnf && m.list.length > 1) S.wins++; gain = me.dnf ? 5 : Math.round((m.list.length > 1 ? PTS[me.pos - 1] : 10) * Math.min(2, 0.7 + 0.1 * m.laps) * (local ? GALAK[S.solo.diff] || 1 : 1.2) + Math.min(60, (stats?.drift || 0) / 60) + me.hits * 4); const old = rankOf(S.rep).name; S.rep += gain; S.save(); const now = rankOf(S.rep).name; if (now !== old) setTimeout(() => this.toast(t('Naik pangkat: {x}!', { x: t(now) })), 1200); }
    this.endRace(); this.garage.setPodium(m.list.filter((q) => !q.dnf).slice(0, 3).map((q) => q.crew)); this.show('hasil', { m, me, gain, stats, record }); this.garage.setView('podium');
  }
  nextCam() { if (this.race && this.ready) { const i = this.race.nextCam(); this.hud.feed(t('Kamera: {x}', { x: t(CAMS[i]) })); } }
  pause() {
    const r = this.race; if (!r || !this.ready || this.modal.firstChild) return; const solo = this.net.local, host = !solo && this.lobby?.host === this.net.pid; if (solo) this.net.paused = true; this.sound.pause(solo); this.input.release(); this.input.active = false;
    const resume = () => { if (this.net && this.race) { this.net.paused = false; this.last = performance.now(); this.input.release(); this.input.active = true; this.sound.pause(false); } };
    const m = this.dialog(`<h3 class="gr">${t(solo ? 'Istirahat dulu' : 'Balapan tetap jalan!')}</h3><button type="button" class="btn" data-a="tutup">${t('Lanjut')}</button><div class="baris"><button type="button" class="btn b2" data-p="cam">${icon('kamera')}<span>${t(CAMS[this.opt.cam])}</span></button><button type="button" class="btn b2" data-p="bisu">${icon(this.opt.mute ? 'bisu' : 'suara')}<span>${t(this.opt.mute ? 'Suara mati' : 'Suara nyala')}</span></button></div><button type="button" class="btn b2" data-p="bantu">${t('Bantuan: {x}', { x: t(BANTU[this.opt.assist]) })}</button>${solo ? '<button type="button" class="btn b2" data-p="ulang">' + t('Ulang dari awal') + '</button>' : ''}${host ? '<button type="button" class="btn b2" data-p="stop">' + t('Hentikan untuk semua') + '</button>' : ''}<button type="button" class="btn pink" data-p="keluar">${t('Keluar balapan')}</button>`, resume);
    m.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; const p = b.dataset.p; if (p === 'cam') { this.nextCam(); b.lastChild.textContent = t(CAMS[this.opt.cam]); if (solo) r.frame(0.0001, true); } else if (p === 'bisu') { this.mute(); b.innerHTML = `${icon(this.opt.mute ? 'bisu' : 'suara')}<span>${t(this.opt.mute ? 'Suara mati' : 'Suara nyala')}</span>`; } else if (p === 'bantu') { this.opt.assist = (this.opt.assist + 1) % 3; this.store.save(); b.textContent = t('Bantuan: {x}', { x: t(BANTU[this.opt.assist]) }); } else { this.onclose = null; this.closeModal(); this.sound.pause(false); if (p === 'ulang') { this.dropRace(); this.startSolo(); } else if (p === 'stop') this.net.send({ t: 'abort' }); else { if (!solo) this.net.send({ t: 'leave' }); this.lobby = null; this.endRace(); if (solo) this.home(); else this.show('lan'); } } });
  }
  touchUi(root) { touchUi(this, root); }
}
const STOP = new Error('dibatalkan');
